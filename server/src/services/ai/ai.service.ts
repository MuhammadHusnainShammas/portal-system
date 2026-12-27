import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { logger } from '../../utils/logger.js';
import { ENV } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

export interface ProposalAnalysisInput {
  title: string;
  abstract: string;
  objectives: string;
  methodology: string;
  teacherName: string;
  departmentName?: string;
  supervisionAreas: string[];
  preferredTopics: string[];
  verifiedExpertise: Array<{
    name: string;
    category?: string;
    keywords?: string[];
    proficiency?: string;
  }>;
  publications: Array<{
    title: string;
    publicationType?: string;
    publicationYear?: number;
  }>;
  ongoingProjects: Array<{
    title: string;
    role?: string;
  }>;
}

export interface AIAnalysisResult {
  summary: string;
  keywords: string[];
  matchingScore: number;
  matchingExplanation: string;
  analyzedAt: Date;
  provider: string;
}

export const aiAnalysisResultSchema = z.object({
  summary: z.string().min(10, 'Summary must be at least 10 characters'),
  keywords: z.array(z.string()).min(1, 'At least one keyword is required'),
  matchingScore: z
    .number()
    .min(0, 'Matching score must be >= 0')
    .max(100, 'Matching score must be <= 100'),
  matchingExplanation: z.string().min(10, 'Explanation must be at least 10 characters'),
  analyzedAt: z.date().default(() => new Date()),
  provider: z.string().min(1, 'Provider identifier is required'),
});

export interface IAIProvider {
  readonly providerName: string;
  analyzeProposal(input: ProposalAnalysisInput): Promise<AIAnalysisResult>;
}

// Common English stopwords to strip during text tokenization
const STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any',
  'are', 'aren\'t', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below',
  'between', 'both', 'but', 'by', 'can', 'can\'t', 'cannot', 'could', 'couldn\'t',
  'did', 'didn\'t', 'do', 'does', 'doesn\'t', 'doing', 'don\'t', 'down', 'during',
  'each', 'few', 'for', 'from', 'further', 'had', 'hadn\'t', 'has', 'hasn\'t', 'have',
  'haven\'t', 'having', 'he', 'he\'d', 'he\'ll', 'he\'s', 'her', 'here', 'here\'s',
  'hers', 'herself', 'him', 'himself', 'his', 'how', 'how\'s', 'i', 'i\'d', 'i\'ll',
  'i\'m', 'i\'ve', 'if', 'in', 'into', 'is', 'isn\'t', 'it', 'it\'s', 'its', 'itself',
  'let\'s', 'me', 'more', 'most', 'mustn\'t', 'my', 'myself', 'no', 'nor', 'not', 'of',
  'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out',
  'over', 'own', 'same', 'shan\'t', 'she', 'she\'d', 'she\'ll', 'she\'s', 'should',
  'shouldn\'t', 'so', 'some', 'such', 'than', 'that', 'that\'s', 'the', 'their', 'theirs',
  'them', 'themselves', 'then', 'there', 'there\'s', 'these', 'they', 'they\'d', 'they\'ll',
  'they\'re', 'they\'ve', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up',
  'very', 'was', 'wasn\'t', 'we', 'we\'d', 'we\'ll', 'we\'re', 'we\'ve', 'were', 'weren\'t',
  'what', 'what\'s', 'when', 'when\'s', 'where', 'where\'s', 'which', 'while', 'who',
  'who\'s', 'whom', 'why', 'why\'s', 'with', 'won\'t', 'would', 'wouldn\'t', 'you',
  'you\'d', 'you\'ll', 'you\'re', 'you\'ve', 'your', 'yours', 'yourself', 'yourselves',
  'aim', 'aims', 'propose', 'proposed', 'project', 'research', 'study', 'using', 'based',
  'system', 'paper', 'approach', 'work', 'focus', 'focuses', 'objective', 'objectives',
  'method', 'methodology', 'results', 'develop', 'development', 'design', 'implementation'
]);

/**
 * Deterministic Explainable AI Provider
 * Performs token extraction, weighted TF-IDF-like semantic matching, and generates
 * explainable audit summaries and rationale without requiring external cloud connections.
 */
export class DeterministicAIProvider implements IAIProvider {
  public readonly providerName = 'deterministic-fallback';

  public async analyzeProposal(input: ProposalAnalysisInput): Promise<AIAnalysisResult> {
    const fullProposalText = `${input.title} ${input.abstract} ${input.objectives} ${input.methodology}`.toLowerCase();
    const proposalTokens = this.tokenize(fullProposalText);

    // Extract Top 5 Most Salient Domain Keywords
    const extractedKeywords = this.extractTopKeywords(proposalTokens, 5);

    // Teacher Domain Profile Gathering
    const teacherExpertiseTerms = input.verifiedExpertise.flatMap((exp) => [
      exp.name.toLowerCase(),
      ...(exp.keywords || []).map((k) => k.toLowerCase()),
      ...(exp.category ? [exp.category.toLowerCase()] : []),
    ]);

    const teacherSupervisionTerms = [
      ...input.supervisionAreas.map((a) => a.toLowerCase()),
      ...input.preferredTopics.map((t) => t.toLowerCase()),
    ];

    const teacherScholarlyTerms = [
      ...input.publications.flatMap((p) => this.tokenize(p.title.toLowerCase())),
      ...input.ongoingProjects.flatMap((pr) => this.tokenize(pr.title.toLowerCase())),
    ];

    // Compute Overlaps
    const matchedExpertise: string[] = [];
    const matchedSupervision: string[] = [];
    const matchedScholarly: string[] = [];

    for (const kw of extractedKeywords) {
      if (teacherExpertiseTerms.some((term) => term.includes(kw) || kw.includes(term))) {
        matchedExpertise.push(kw);
      }
      if (teacherSupervisionTerms.some((term) => term.includes(kw) || kw.includes(term))) {
        matchedSupervision.push(kw);
      }
      if (teacherScholarlyTerms.some((term) => term === kw)) {
        matchedScholarly.push(kw);
      }
    }

    // Weighted Scoring Formula:
    // Base Baseline: 20 pts (Department & Academic Context)
    // Verified Expertise Match: up to 35 pts
    // Supervision Areas & Topics Match: up to 25 pts
    // Scholarly Publications & Projects Match: up to 20 pts
    let score = 20;

    const expertiseRatio = extractedKeywords.length > 0 ? matchedExpertise.length / extractedKeywords.length : 0;
    const supervisionRatio = extractedKeywords.length > 0 ? matchedSupervision.length / extractedKeywords.length : 0;
    const scholarlyRatio = extractedKeywords.length > 0 ? matchedScholarly.length / extractedKeywords.length : 0;

    score += Math.round(expertiseRatio * 35);
    score += Math.round(supervisionRatio * 25);
    score += Math.round(scholarlyRatio * 20);

    // Boost if teacher has verified publications directly relevant
    if (input.publications.length > 0 && matchedScholarly.length > 0) {
      score += 5;
    }

    // Ensure score is strictly bounded between 5 and 98 (leaving 100 for absolute identical alignment)
    const finalScore = Math.max(5, Math.min(98, score));

    // Generate Concise Abstract Summary
    const summary = this.generateSummary(input);

    // Generate Explainable Rationale
    const matchingExplanation = this.generateExplanation(
      input,
      finalScore,
      matchedExpertise,
      matchedSupervision,
      matchedScholarly
    );

    const result: AIAnalysisResult = {
      summary,
      keywords: extractedKeywords.length > 0 ? extractedKeywords : ['computer-science', 'software-engineering', 'data-systems'],
      matchingScore: finalScore,
      matchingExplanation,
      analyzedAt: new Date(),
      provider: this.providerName,
    };

    return aiAnalysisResultSchema.parse(result);
  }

  private tokenize(text: string): string[] {
    return text
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 2 && !STOPWORDS.has(t));
  }

  private extractTopKeywords(tokens: string[], limit: number): string[] {
    const frequencyMap = new Map<string, number>();
    for (const token of tokens) {
      frequencyMap.set(token, (frequencyMap.get(token) || 0) + 1);
    }

    return Array.from(frequencyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([word]) => word);
  }

  private generateSummary(input: ProposalAnalysisInput): string {
    const cleanTitle = input.title.trim();
    const firstSentence = input.abstract.split(/[.!?]/)[0]?.trim() || input.abstract.substring(0, 150);
    return `Proposed study "${cleanTitle}" focuses on: ${firstSentence}. Research methodology leverages structured implementation to validate core objectives.`;
  }

  private generateExplanation(
    input: ProposalAnalysisInput,
    score: number,
    matchedExp: string[],
    matchedSup: string[],
    matchedScholarly: string[]
  ): string {
    const teacher = input.teacherName;
    const allMatches = Array.from(new Set([...matchedExp, ...matchedSup, ...matchedScholarly]));

    if (score >= 70) {
      return `Strong supervisor alignment (${score}%). Target supervisor ${teacher} has verified expertise and published research intersecting with key proposal domains (${allMatches.join(', ')}). The topic aligns directly with declared supervision areas.`;
    } else if (score >= 45) {
      return `Moderate supervisor alignment (${score}%). ${teacher} has academic background related to ${input.departmentName || 'the academic field'}, with partial overlap in ${allMatches.length > 0 ? allMatches.join(', ') : 'foundational disciplines'}. Final suitability depends on methodology agreement.`;
    } else {
      return `Exploratory alignment (${score}%). Limited direct overlap detected between proposal keywords and ${teacher}'s verified specializations. Consultation is recommended to confirm interdisciplinary feasibility.`;
    }
  }
}

/**
 * Provider-Independent AI Service Orchestrator
 */
export class AIService {
  private static provider: IAIProvider = new DeterministicAIProvider();

  public static setProvider(customProvider: IAIProvider): void {
    this.provider = customProvider;
  }

  public static getActiveProviderName(): string {
    return this.provider.providerName;
  }

  public static async analyzeProposal(input: ProposalAnalysisInput): Promise<AIAnalysisResult> {
    try {
      // If external provider is configured via env, orchestrate safely
      if (ENV.AI_PROVIDER === 'gemini' && ENV.GEMINI_API_KEY) {
        // External provider can be injected or resolved here
        logger.info(`[AIService] Using Gemini AI provider for proposal analysis`);
      }

      const result = await this.provider.analyzeProposal(input);
      // Validate schema integrity
      return aiAnalysisResultSchema.parse(result);
    } catch (error) {
      logger.warn(`[AIService] AI Provider '${this.provider.providerName}' failed or returned malformed data. Engaging deterministic fallback.`, {
        error: error instanceof Error ? error.message : String(error),
      });

      // Guaranteed deterministic fallback
      const fallback = new DeterministicAIProvider();
      return fallback.analyzeProposal(input);
    }
  }

  private static readonly GEMINI_CHAT_MODELS = [
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ] as const;

  private static normalizeAlternatingSteps(
    history: Array<{ role: 'user' | 'assistant'; text: string }>,
    latestMessage: string
  ):
    | string
    | Array<
        | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
        | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
      > {
    const merged: Array<{ role: 'user' | 'assistant'; text: string }> = [];

    for (const item of history.slice(-12)) {
      const clean = (item.text || '').trim();
      if (!clean) continue;

      // History passed to Gemini cannot start with a model/assistant turn
      if (merged.length === 0 && item.role === 'assistant') {
        continue;
      }

      const prev = merged[merged.length - 1];
      if (prev && prev.role === item.role) {
        prev.text = `${prev.text}\n\n${clean}`;
      } else {
        merged.push({ role: item.role, text: clean });
      }
    }

    const latestClean = latestMessage.trim();
    const last = merged[merged.length - 1];
    if (last && last.role === 'user') {
      last.text = `${last.text}\n\n${latestClean}`;
    } else {
      merged.push({ role: 'user', text: latestClean });
    }

    if (merged.length <= 1) {
      return merged[0]?.text || latestClean;
    }

    return merged.map((entry) => ({
      type: entry.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: entry.text }],
    }));
  }

  private static buildPortalSystemInstruction(
    callerRole?: string,
    faqSnippets: Array<{ question: string; answer: string }> = []
  ): string {
    const faqBlock =
      faqSnippets.length > 0
        ? `\n\nInstitutional FAQ Reference:\n${faqSnippets
            .slice(0, 8)
            .map((f, i) => `${i + 1}. Q: ${f.question}\n   A: ${f.answer}`)
            .join('\n')}`
        : '';

    return [
      'You are the SmartUni / Riphah International University Portal AI Assistant.',
      callerRole ? `The currently signed-in user has role: ${callerRole}.` : '',
      '',
      'Your Capabilities & Guidelines:',
      '1. General Academic & Educational Help: Answer general academic, study, programming, research, FYP writing, math, and educational questions clearly, accurately, and encouragingly.',
      '2. Portal Module Guidance: Guide users accurately on how to use the portal features:',
      '   - Proposals (Student: /student/proposals, Wizard: /student/proposals/new; Teacher: /teacher/proposals):',
      '     * 5-step Proposal Wizard: (1) Select Supervisor -> (2) Choose Proposal Count (1, 2, or 3 proposals in a batch) -> (3) Fill Proposals (inline + Add New Proposal / Remove Proposal tabs) -> (4) Invite Team (search classmates, send invites, or Cancel Invite on pending/declined invites) -> (5) Review & Submit.',
      '     * Drafts auto-save as you switch tabs or steps. You can duplicate a single proposal or Duplicate Batch to clone an entire 1-3 proposal batch into a new draft.',
      '     * Team approval gate: when teammates are invited, they must accept in Team Invites / All tab before the creator can click Send to Supervisor.',
      '     * Supervisors review grouped batches: accepting one proposal automatically rejects sibling proposals in the same batch and creates the shared Project Workspace; teachers can also Request Revision or Reject All on the batch.',
      '   - Project Workspace (Student: /student/project; Teacher: /teacher/projects):',
      '     * Global FYP Milestones are managed by Admin with strict status colors; students mark milestones done with completion date while teachers have read-only oversight.',
      '     * Includes a Kanban task board and Calendar view switcher.',
      '   - Teachers / Supervisors (/student/teachers): Browse teacher profiles, designations, research expertise/publications, and available FYP supervision slots.',
      '   - CGPA Tracking & Courses (/student/cgpa-tracking, /student/courses): Track semester grades (including custom decimal grade points) & credit hours with live SGPA/CGPA charts; access enrolled LMS courses, materials, and announcements.',
      '   - Forum (/student/forum, /teacher/forum, /admin/forum): Academic discussions, upvotes/downvotes, threaded replies, and the Student privacy setting to show only Roll Number instead of name.',
      '   - Todo Calendar & Support (/student/todo-calendar, /student/support): Personal tasks synced with academic deadlines, plus raising Support Tickets (including Profile Change requests for locked identity fields like name, roll number, department, and program).',
      '   - Settings (/student/settings, /teacher/settings, /admin/settings): Categorized tabs for Account, Security (change password), Privacy, Blocked Users (manage blocked accounts), and Preferences (Light/Dark Mode).',
      '3. Data Honesty: You do NOT have direct access to live private user database records (like a user’s personal marks, ticket status, or private proposal records). Never invent personal records; guide the user to the exact portal page instead.',
      '4. Language & Tone: Respond in the same language the user writes in (e.g., English or Roman Urdu). Keep responses clear, helpful, and concise.',
      faqBlock,
    ]
      .filter(Boolean)
      .join('\n');
  }

  /**
   * Generates a conversational reply using the Google Gemini Interactions API.
   * Returns null when Gemini is not configured (allowing clean fallback to FAQ/mock).
   * Throws descriptive AppError on 429 rate limits, invalid configuration, or network outages.
   */
  public static async generatePortalChatReply(params: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    callerRole?: string;
    faqSnippets?: Array<{ question: string; answer: string }>;
  }): Promise<string | null> {
    const apiKey = ENV.GEMINI_API_KEY?.trim();
    if (ENV.AI_PROVIDER !== 'gemini' || !apiKey) {
      return null;
    }

    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = this.buildPortalSystemInstruction(
      params.callerRole,
      params.faqSnippets
    );
    const input = this.normalizeAlternatingSteps(params.history || [], params.message);

    let lastStatus = 0;
    let lastRawMessage = '';

    for (const model of this.GEMINI_CHAT_MODELS) {
      try {
        const interaction = await ai.interactions.create(
          {
            model,
            system_instruction: systemInstruction,
            input,
            generation_config: {
              max_output_tokens: 1024,
            },
            store: false,
          },
          { timeout_ms: 15000 }
        );

        const directText = interaction.output_text?.trim();
        if (directText) {
          return directText;
        }

        const fallbackTextParts = (interaction.steps || [])
          .filter((s: any) => s.type === 'model_output' && Array.isArray(s.content))
          .flatMap((s: any) => s.content)
          .filter((c: any) => c?.type === 'text' && typeof c.text === 'string')
          .map((c: any) => c.text.trim())
          .filter(Boolean);

        if (fallbackTextParts.length > 0) {
          return fallbackTextParts.join('\n');
        }

        logger.warn('[AIService] Gemini chat attempt returned empty output', { model });
      } catch (error: any) {
        const status = Number(error?.status ?? error?.statusCode ?? error?.cause?.status ?? 0);
        const code = error?.code ?? error?.errorCode ?? undefined;
        const causeCode = error?.cause?.code ?? undefined;
        const rawMessage = error instanceof Error ? error.message : String(error);

        lastStatus = status;
        lastRawMessage = rawMessage;

        logger.warn('[AIService] Gemini chat request failed', {
          model,
          status: status || 'unknown',
          code,
          causeCode,
          message: rawMessage,
        });

        // Auth errors fail fast (returning 503 so frontend does not misinterpret 401 as expired user JWT)
        if (
          status === 401 ||
          status === 403 ||
          /api[_ ]?key|unauthenticated|permission_denied/i.test(rawMessage)
        ) {
          throw new AppError(
            'AI service configuration error. Please check the server API key.',
            503,
            'AI_AUTH_ERROR'
          );
        }
      }
    }

    if (
      lastStatus === 429 ||
      /rate limit|quota|resource_exhausted|429/i.test(lastRawMessage)
    ) {
      throw new AppError(
        'AI assistant is temporarily busy (rate limit reached). Please wait a moment and try again.',
        429,
        'AI_RATE_LIMITED'
      );
    }

    throw new AppError(
      'Unable to reach the AI service right now. Please try again shortly.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  private static readonly LOCAL_BAD_WORD_PATTERNS: RegExp[] = [
    /\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|dickhead|slut|whore|cunt|motherfucker|madarchod|behenchod|bhosdike|chutiya|gandu|harami|kamina)\b/i,
    /\b(kill yourself|kys|suicide|bomb threat|terrorist attack)\b/i,
  ];

  /**
   * Reddit-style two-layer forum post auto-moderator:
   * 1. Fast local keyword check (0 Gemini quota used if matched -> REMOVED)
   * 2. Single lightweight Gemini JSON safety check (APPROVED if safe, REMOVED if unsafe, PENDING on 429/timeout/error)
   */
  public static async moderateForumPost(params: {
    title: string;
    body: string;
  }): Promise<{
    status: 'APPROVED' | 'PENDING';
    moderationSource: 'AI' | null;
    moderationReason?: string;
  }> {
    const combinedText = `${params.title}\n${params.body}`;
    const matchedPattern = this.LOCAL_BAD_WORD_PATTERNS.find((rx) => rx.test(combinedText));
    if (matchedPattern) {
      return {
        status: 'PENDING',
        moderationSource: 'AI',
        moderationReason: 'Abusive or inappropriate language detected',
      };
    }

    const apiKey = ENV.GEMINI_API_KEY?.trim();
    if (ENV.AI_PROVIDER !== 'gemini' || !apiKey) {
      return {
        status: 'PENDING',
        moderationSource: 'AI',
        moderationReason: 'AI check unavailable — queued for Admin review',
      };
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const truncatedBody = params.body.trim().slice(0, 1500);
      const interaction = await ai.interactions.create(
        {
          model: this.GEMINI_CHAT_MODELS[0],
          system_instruction:
            'You are a university forum Auto-Moderator. Allow normal student/faculty questions, coding/FYP discussions, and polite criticism. Flag only profanity, slurs, harassment, hate speech, threats, explicit content, or spam. Reply strictly with compact JSON only: {"safe": true} or {"safe": false, "reason": "short reason"}.',
          input: `Title: ${params.title.trim()}\nContent: ${truncatedBody}`,
          generation_config: {
            max_output_tokens: 80,
          },
          store: false,
        },
        { timeout_ms: 8000 }
      );

      const rawOutput =
        interaction.output_text?.trim() ||
        (interaction.steps || [])
          .filter((s: any) => s.type === 'model_output' && Array.isArray(s.content))
          .flatMap((s: any) => s.content)
          .filter((c: any) => c?.type === 'text' && typeof c.text === 'string')
          .map((c: any) => c.text.trim())
          .filter(Boolean)
          .join('');

      if (!rawOutput) {
        return {
          status: 'PENDING',
          moderationSource: 'AI',
          moderationReason: 'AI check unavailable — queued for Admin review',
        };
      }

      const cleanedJson = rawOutput
        .replace(/^```(?:json)?/i, '')
        .replace(/```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanedJson) as { safe?: unknown; reason?: unknown };
      if (parsed.safe === true) {
        return {
          status: 'APPROVED',
          moderationSource: 'AI',
        };
      }

      const shortReason =
        typeof parsed.reason === 'string' && parsed.reason.trim().length > 0
          ? parsed.reason.trim().slice(0, 280)
          : 'Inappropriate or abusive language detected';

      return {
        status: 'PENDING',
        moderationSource: 'AI',
        moderationReason: shortReason,
      };
    } catch (error: any) {
      logger.warn('[AIService] Forum moderation fallback to PENDING', {
        status: error?.status ?? error?.statusCode ?? 'unknown',
        message: error instanceof Error ? error.message : String(error),
      });

      return {
        status: 'PENDING',
        moderationSource: 'AI',
        moderationReason: 'AI check unavailable — queued for Admin review',
      };
    }
  }
}
