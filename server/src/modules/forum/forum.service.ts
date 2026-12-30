import { Types } from 'mongoose';
import {
  ForumPost,
  FORUM_CATEGORIES,
  FORUM_FLAIRS,
  FORUM_POST_STATUSES,
  ForumPostStatus,
} from '../../models/ForumPost.js';
import { ForumReply } from '../../models/ForumReply.js';
import { User } from '../../models/User.js';
import { UserRole, buildRoleRoute } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { AIService } from '../../services/ai/ai.service.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import {
  CreateForumPostInput,
  UpdateForumPostInput,
  CreateForumReplyInput,
  UpdateForumReplyInput,
} from './forum.validator.js';

const APPROVED_POST_CONDITION = {
  $or: [{ status: 'APPROVED' }, { status: { $exists: false } }, { status: null }],
};

export interface SerializedForumAuthor {
  profileId: string | null;
  displayName: string | null;
  rollNo: string | null;
  avatarUrl: string | null;
  role: UserRole;
  isNameHidden: boolean;
  isAuthor: boolean;
}

export class ForumService {
  private static serializeAuthor(
    author: any,
    viewerUserId: string,
    viewerRole: string
  ): SerializedForumAuthor {
    const authorId = (author?._id || author?.id || author)?.toString?.() || '';
    const isAuthor = authorId === viewerUserId;
    const role: UserRole = author?.role || UserRole.STUDENT;
    const hideName = role === UserRole.STUDENT && Boolean(author?.hideNameInForum);
    const isPublicProfile = author?.isProfilePublic !== false;
    const isFacultyOrAdmin = viewerRole === UserRole.TEACHER || viewerRole === UserRole.ADMIN;

    // Never expose clickable identity/name if student hides name in forum AND set profile private
    const canLinkStudentProfile =
      role === UserRole.STUDENT &&
      (isAuthor || isFacultyOrAdmin || !hideName || isPublicProfile);

    if (hideName) {
      return {
        profileId: canLinkStudentProfile ? authorId : null,
        displayName: null,
        rollNo: author?.identifier || 'Student',
        avatarUrl: null,
        role,
        isNameHidden: true,
        isAuthor,
      };
    }

    const fullName =
      `${author?.firstName || ''} ${author?.lastName || ''}`.trim() || 'University User';
    const clickableProfileId =
      (role === UserRole.STUDENT && canLinkStudentProfile) || role === UserRole.TEACHER
        ? authorId
        : null;

    return {
      profileId: clickableProfileId,
      displayName: fullName,
      rollNo: role === UserRole.STUDENT ? author?.identifier || null : null,
      avatarUrl: author?.avatarUrl || null,
      role,
      isNameHidden: false,
      isAuthor,
    };
  }

  private static computeVoteMetrics(doc: any, viewerUserId: string) {
    const upvotesArr: string[] = Array.isArray(doc.upvotes)
      ? doc.upvotes.map((id: any) => id.toString())
      : Array.isArray(doc.likes)
        ? doc.likes.map((id: any) => id.toString())
        : [];
    const downvotesArr: string[] = Array.isArray(doc.downvotes)
      ? doc.downvotes.map((id: any) => id.toString())
      : [];

    const hasUp = upvotesArr.includes(viewerUserId);
    const hasDown = downvotesArr.includes(viewerUserId);
    const userVote: 1 | -1 | 0 = hasUp ? 1 : hasDown ? -1 : 0;
    const score = upvotesArr.length - downvotesArr.length;

    return {
      upvotesCount: upvotesArr.length,
      downvotesCount: downvotesArr.length,
      score,
      userVote,
    };
  }

  private static serializePost(post: any, viewerUserId: string, viewerRole: string) {
    const voteMetrics = this.computeVoteMetrics(post, viewerUserId);
    const isAdminViewer = viewerRole === UserRole.ADMIN;
    const rawStatus = post.status || 'APPROVED';
    const normalizedStatus: ForumPostStatus =
      rawStatus === 'REJECTED' ? 'REMOVED' : (rawStatus as ForumPostStatus);
    const moderationReason = post.moderationReason || post.aiFlagReason || undefined;

    return {
      id: (post._id || post.id).toString(),
      title: post.title,
      body: post.body,
      category: post.category,
      flair: post.flair,
      author: this.serializeAuthor(post.author, viewerUserId, viewerRole),
      ...voteMetrics,
      replyCount: post.replyCount ?? 0,
      ...(isAdminViewer
        ? {
            status: normalizedStatus,
            moderationSource: post.moderationSource ?? null,
            moderationReason,
            moderatedAt: post.moderatedAt ? new Date(post.moderatedAt).toISOString() : null,
          }
        : {}),
      editedAt: post.editedAt ? new Date(post.editedAt).toISOString() : null,
      createdAt: new Date(post.createdAt).toISOString(),
      updatedAt: new Date(post.updatedAt).toISOString(),
    };
  }

  private static serializeReply(reply: any, viewerUserId: string, viewerRole: string) {
    const voteMetrics = this.computeVoteMetrics(reply, viewerUserId);

    return {
      id: (reply._id || reply.id).toString(),
      postId: (reply.postId?._id || reply.postId).toString(),
      parentReplyId: reply.parentReplyId ? reply.parentReplyId.toString() : null,
      body: reply.body,
      author: this.serializeAuthor(reply.author, viewerUserId, viewerRole),
      ...voteMetrics,
      editedAt: reply.editedAt ? new Date(reply.editedAt).toISOString() : null,
      createdAt: new Date(reply.createdAt).toISOString(),
      updatedAt: new Date(reply.updatedAt).toISOString(),
    };
  }

  public static async listPosts(
    universityId: string,
    viewerUserId: string,
    viewerRole: string,
    query: {
      category?: string;
      flair?: string;
      search?: string;
      sort?: string;
      status?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const uniObjId = new Types.ObjectId(universityId);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;
    const isAdminViewer = viewerRole === UserRole.ADMIN;

    const andConditions: Record<string, any>[] = [{ universityId: uniObjId }];

    if (isAdminViewer) {
      const requestedStatus =
        query.status === 'REJECTED'
          ? 'REMOVED'
          : query.status && (FORUM_POST_STATUSES as readonly string[]).includes(query.status)
            ? (query.status as ForumPostStatus)
            : 'APPROVED';

      if (requestedStatus === 'APPROVED') {
        andConditions.push(APPROVED_POST_CONDITION);
      } else if (requestedStatus === 'REMOVED') {
        andConditions.push({ status: { $in: ['REMOVED', 'REJECTED'] } });
      } else {
        andConditions.push({ status: 'PENDING' });
      }
    } else {
      // Shadow moderation: non-admin users see all APPROVED posts plus ONLY their own PENDING posts
      andConditions.push({
        $or: [
          APPROVED_POST_CONDITION,
          { author: new Types.ObjectId(viewerUserId), status: 'PENDING' },
        ],
      });
    }

    if (
      query.category &&
      query.category !== 'All' &&
      (FORUM_CATEGORIES as readonly string[]).includes(query.category)
    ) {
      andConditions.push({ category: query.category });
    }

    if (
      query.flair &&
      query.flair !== 'All' &&
      (FORUM_FLAIRS as readonly string[]).includes(query.flair)
    ) {
      andConditions.push({ flair: query.flair });
    }

    if (query.search && query.search.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');

      const matchingAuthors = await User.find({
        universityId: uniObjId,
        $or: [
          { identifier: regex },
          {
            $and: [
              { $or: [{ firstName: regex }, { lastName: regex }] },
              {
                $or: [
                  { role: { $ne: UserRole.STUDENT } },
                  { hideNameInForum: { $ne: true } },
                ],
              },
            ],
          },
        ],
      })
        .select('_id')
        .lean();

      const authorIds = matchingAuthors.map((u) => u._id);

      andConditions.push({
        $or: [
          { title: regex },
          { body: regex },
          { category: regex },
          { flair: regex },
          ...(authorIds.length > 0 ? [{ author: { $in: authorIds } }] : []),
        ],
      });
    }

    const filter: Record<string, any> =
      andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    const sortMode = query.sort || 'newest';
    let posts: any[] = [];
    let total = 0;

    if (sortMode === 'mostLiked') {
      const [aggResults, totalCount] = await Promise.all([
        ForumPost.aggregate([
          { $match: filter },
          {
            $addFields: {
              scoreSort: {
                $subtract: [
                  { $size: { $ifNull: ['$upvotes', []] } },
                  { $size: { $ifNull: ['$downvotes', []] } },
                ],
              },
            },
          },
          { $sort: { scoreSort: -1, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
        ]),
        ForumPost.countDocuments(filter),
      ]);

      total = totalCount;
      const authorIds = Array.from(
        new Set(aggResults.map((p) => p.author?.toString()).filter(Boolean))
      );
      const authors = await User.find({ _id: { $in: authorIds } })
        .select('firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl')
        .lean();
      const authorMap = new Map(authors.map((a) => [a._id.toString(), a]));

      posts = aggResults.map((p) => ({
        ...p,
        author: authorMap.get(p.author?.toString()) || null,
      }));
    } else {
      const sortObj: Record<string, 1 | -1> =
        sortMode === 'mostDiscussed' ? { replyCount: -1, createdAt: -1 } : { createdAt: -1 };

      const [docs, totalCount] = await Promise.all([
        ForumPost.find(filter)
          .populate(
            'author',
            'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
          )
          .sort(sortObj)
          .skip(skip)
          .limit(limit)
          .lean(),
        ForumPost.countDocuments(filter),
      ]);

      posts = docs;
      total = totalCount;
    }

    let adminCounts:
      | { approved: number; pending: number; removed: number }
      | undefined;

    if (isAdminViewer) {
      const [approved, pending, removed] = await Promise.all([
        ForumPost.countDocuments({ universityId: uniObjId, ...APPROVED_POST_CONDITION }),
        ForumPost.countDocuments({ universityId: uniObjId, status: 'PENDING' }),
        ForumPost.countDocuments({ universityId: uniObjId, status: { $in: ['REMOVED', 'REJECTED'] } }),
      ]);
      adminCounts = { approved, pending, removed };
    }

    return {
      posts: posts.map((p) => this.serializePost(p, viewerUserId, viewerRole)),
      ...(adminCounts ? { counts: adminCounts } : {}),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public static async getPostDetail(
    postId: string,
    universityId: string,
    viewerUserId: string,
    viewerRole: string
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const post = await ForumPost.findOne({
      _id: new Types.ObjectId(postId),
      universityId: new Types.ObjectId(universityId),
    })
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    const postStatus = (post as any).status || 'APPROVED';
    const postAuthorId =
      (post.author as any)?._id?.toString?.() || (post.author as any)?.toString?.() || '';
    const isAuthorPending = postAuthorId === viewerUserId && postStatus === 'PENDING';
    if (viewerRole !== UserRole.ADMIN && postStatus !== 'APPROVED' && !isAuthorPending) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    const replies = await ForumReply.find({
      postId: post._id,
      universityId: new Types.ObjectId(universityId),
    })
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .sort({ createdAt: 1 })
      .lean();

    return {
      post: this.serializePost(post, viewerUserId, viewerRole),
      replies: replies.map((r) => this.serializeReply(r, viewerUserId, viewerRole)),
    };
  }

  public static async createPost(
    universityId: string,
    authorUserId: string,
    authorRole: string,
    input: CreateForumPostInput,
    ipAddress?: string
  ) {
    const uniObjId = new Types.ObjectId(universityId);
    const authorObjId = new Types.ObjectId(authorUserId);
    const authorDoc = await User.findById(authorObjId).select('email identifier').lean();

    if (authorRole === UserRole.ADMIN) {
      const now = new Date();
      const created = await ForumPost.create({
        universityId: uniObjId,
        title: input.title,
        body: input.body,
        category: input.category || 'General',
        flair: input.flair,
        author: authorObjId,
        upvotes: [],
        downvotes: [],
        replyCount: 0,
        status: 'APPROVED',
        moderationSource: 'ADMIN',
        moderatedAt: now,
      });

      await SystemLogService.record({
        universityId: uniObjId,
        action: 'FORUM_ADMIN_APPROVED',
        category: 'FORUM_MODERATION',
        actor: authorObjId,
        targetUser: authorObjId,
        postId: created._id,
        source: 'ADMIN',
        email: authorDoc?.email,
        rollNo: authorDoc?.identifier,
        status: 'SUCCESS',
        message: `Admin published forum post "${input.title.slice(0, 80)}"`,
        ipAddress,
      });

      const populated = await ForumPost.findById(created._id)
        .populate(
          'author',
          'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
        )
        .lean();

      return this.serializePost(populated, authorUserId, authorRole);
    }

    // Save initially as PENDING so post is never public before moderation completes
    const created = await ForumPost.create({
      universityId: uniObjId,
      title: input.title,
      body: input.body,
      category: input.category || 'General',
      flair: input.flair,
      author: authorObjId,
      upvotes: [],
      downvotes: [],
      replyCount: 0,
      status: 'PENDING',
      moderationSource: null,
    });

    const outcome = await AIService.moderateForumPost({
      title: input.title,
      body: input.body,
    });

    const moderatedAt = new Date();
    await ForumPost.updateOne(
      { _id: created._id },
      {
        $set: {
          status: outcome.status,
          moderationSource: outcome.moderationSource,
          moderatedAt,
          ...(outcome.moderationReason ? { moderationReason: outcome.moderationReason } : {}),
        },
      }
    );

    const logAction =
      outcome.status === 'APPROVED' ? 'FORUM_AUTO_APPROVED' : 'FORUM_PENDING_REVIEW';

    const logStatus = outcome.status === 'APPROVED' ? 'SUCCESS' : 'WARNING';

    const logMessage =
      outcome.status === 'APPROVED'
        ? `Auto-Moderator approved forum post "${input.title.slice(0, 80)}"`
        : `Auto-Moderator held forum post "${input.title.slice(0, 80)}" in Admin review queue`;

    await SystemLogService.record({
      universityId: uniObjId,
      action: logAction,
      category: 'FORUM_MODERATION',
      actor: authorObjId,
      targetUser: authorObjId,
      postId: created._id,
      source: 'AI',
      reason: outcome.moderationReason,
      email: authorDoc?.email,
      rollNo: authorDoc?.identifier,
      status: logStatus,
      message: logMessage,
      ipAddress,
    });

    const populated = await ForumPost.findById(created._id)
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    return this.serializePost(populated, authorUserId, authorRole);
  }

  public static async updatePost(
    postId: string,
    universityId: string,
    callerUserId: string,
    callerRole: string,
    input: UpdateForumPostInput
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const post = await ForumPost.findOne({
      _id: new Types.ObjectId(postId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    if (post.author.toString() !== callerUserId) {
      throw new AppError('Only the original author can edit this post', 403, 'FORBIDDEN');
    }

    if (input.title !== undefined) post.title = input.title;
    if (input.body !== undefined) post.body = input.body;
    if (input.category !== undefined) post.category = input.category;
    if (input.flair !== undefined) post.flair = input.flair;
    post.editedAt = new Date();

    await post.save();

    const populated = await ForumPost.findById(post._id)
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    return this.serializePost(populated, callerUserId, callerRole);
  }

  public static async deletePost(
    postId: string,
    universityId: string,
    callerUserId: string,
    callerRole: string
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const post = await ForumPost.findOne({
      _id: new Types.ObjectId(postId),
      universityId: uniObjId,
    });

    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    if (callerRole !== UserRole.ADMIN && post.author.toString() !== callerUserId) {
      throw new AppError('Only the original author or an admin can delete this post', 403, 'FORBIDDEN');
    }

    await Promise.all([
      ForumReply.deleteMany({ postId: post._id, universityId: uniObjId }),
      ForumPost.deleteOne({ _id: post._id }),
    ]);
  }

  public static async approvePost(
    postId: string,
    universityId: string,
    adminUserId: string,
    ipAddress?: string
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const now = new Date();

    const post = await ForumPost.findOneAndUpdate(
      {
        _id: new Types.ObjectId(postId),
        universityId: uniObjId,
      },
      {
        $set: {
          status: 'APPROVED',
          moderationSource: 'ADMIN',
          moderatedAt: now,
        },
        $unset: {
          moderationReason: '',
          aiFlagReason: '',
        },
      },
      { new: true }
    )
      .populate(
        'author',
        'firstName lastName email identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    const authorObj: any = post.author;
    await SystemLogService.record({
      universityId: uniObjId,
      action: 'FORUM_ADMIN_APPROVED',
      category: 'FORUM_MODERATION',
      actor: new Types.ObjectId(adminUserId),
      targetUser: authorObj?._id || null,
      postId: post._id,
      source: 'ADMIN',
      email: authorObj?.email,
      rollNo: authorObj?.identifier,
      status: 'SUCCESS',
      message: `Admin approved forum post "${String(post.title || '').slice(0, 80)}"`,
      ipAddress,
    });

    return this.serializePost(post, adminUserId, UserRole.ADMIN);
  }

  public static async removePost(
    postId: string,
    universityId: string,
    adminUserId: string,
    reason?: string,
    ipAddress?: string
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const now = new Date();
    const resolvedReason =
      reason && reason.trim().length > 0
        ? reason.trim().slice(0, 280)
        : 'Removed by university moderator for violating community guidelines';

    const post = await ForumPost.findOneAndUpdate(
      {
        _id: new Types.ObjectId(postId),
        universityId: uniObjId,
      },
      {
        $set: {
          status: 'REMOVED',
          moderationSource: 'ADMIN',
          moderationReason: resolvedReason,
          moderatedAt: now,
        },
      },
      { new: true }
    )
      .populate(
        'author',
        'firstName lastName email identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    const authorObj: any = post.author;
    await SystemLogService.record({
      universityId: uniObjId,
      action: 'FORUM_ADMIN_REMOVED',
      category: 'FORUM_MODERATION',
      actor: new Types.ObjectId(adminUserId),
      targetUser: authorObj?._id || null,
      postId: post._id,
      source: 'ADMIN',
      reason: resolvedReason,
      email: authorObj?.email,
      rollNo: authorObj?.identifier,
      status: 'FAILED',
      message: `Admin removed forum post "${String(post.title || '').slice(0, 80)}"`,
      ipAddress,
    });

    return this.serializePost(post, adminUserId, UserRole.ADMIN);
  }

  private static async applyVoteToggle(
    ModelRef: typeof ForumPost | typeof ForumReply,
    itemId: string,
    universityId: string,
    callerUserId: string,
    vote: 'up' | 'down'
  ) {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new AppError('Invalid item ID format', 400, 'INVALID_ID');
    }

    const doc: any = await (ModelRef as any).findOne({
      _id: new Types.ObjectId(itemId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!doc) {
      throw new AppError('Forum item not found', 404, 'NOT_FOUND');
    }

    const upvotes: Types.ObjectId[] = Array.isArray(doc.upvotes) ? doc.upvotes : [];
    const downvotes: Types.ObjectId[] = Array.isArray(doc.downvotes) ? doc.downvotes : [];
    const hasUp = upvotes.some((id) => id.toString() === callerUserId);
    const hasDown = downvotes.some((id) => id.toString() === callerUserId);

    const callerObjId = new Types.ObjectId(callerUserId);

    let nextUp = upvotes.filter((id) => id.toString() !== callerUserId);
    let nextDown = downvotes.filter((id) => id.toString() !== callerUserId);

    if (vote === 'up' && !hasUp) {
      nextUp.push(callerObjId);
    } else if (vote === 'down' && !hasDown) {
      nextDown.push(callerObjId);
    }

    doc.upvotes = nextUp;
    doc.downvotes = nextDown;
    await doc.save();

    const userVote: 1 | -1 | 0 =
      vote === 'up' && !hasUp ? 1 : vote === 'down' && !hasDown ? -1 : 0;

    return {
      upvotesCount: nextUp.length,
      downvotesCount: nextDown.length,
      score: nextUp.length - nextDown.length,
      userVote,
    };
  }

  public static async votePost(
    postId: string,
    universityId: string,
    callerUserId: string,
    vote: 'up' | 'down'
  ) {
    return this.applyVoteToggle(ForumPost, postId, universityId, callerUserId, vote);
  }

  public static async createReply(
    postId: string,
    universityId: string,
    callerUserId: string,
    callerRole: string,
    input: CreateForumReplyInput
  ) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new AppError('Invalid post ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const postObjId = new Types.ObjectId(postId);

    const post = await ForumPost.findOne({ _id: postObjId, universityId: uniObjId });
    if (!post) {
      throw new AppError('Forum post not found', 404, 'NOT_FOUND');
    }

    let parentReplyDoc: any = null;
    let parentObjId: Types.ObjectId | null = null;
    if (input.parentReplyId) {
      if (!Types.ObjectId.isValid(input.parentReplyId)) {
        throw new AppError('Invalid parent reply ID', 400, 'INVALID_ID');
      }
      const parentReply = await ForumReply.findOne({
        _id: new Types.ObjectId(input.parentReplyId),
        postId: postObjId,
        universityId: uniObjId,
      });
      if (!parentReply) {
        throw new AppError('Parent reply not found on this post', 404, 'NOT_FOUND');
      }
      parentReplyDoc = parentReply;
      parentObjId = parentReply._id;
    }

    const reply = await ForumReply.create({
      universityId: uniObjId,
      postId: postObjId,
      parentReplyId: parentObjId,
      body: input.body,
      author: new Types.ObjectId(callerUserId),
      upvotes: [],
      downvotes: [],
    });

    const totalReplies = await ForumReply.countDocuments({
      postId: postObjId,
      universityId: uniObjId,
    });
    await ForumPost.updateOne({ _id: postObjId }, { $set: { replyCount: totalReplies } });

    const populated = await ForumReply.findById(reply._id)
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    void this.dispatchReplyNotifications({
      universityId,
      callerUserId,
      post,
      parentReply: parentReplyDoc,
      replyAuthor: populated?.author,
      replyBody: input.body,
    });

    return {
      reply: this.serializeReply(populated, callerUserId, callerRole),
      replyCount: totalReplies,
    };
  }

  private static extractAuthorIdString(authorRef: unknown): string {
    if (!authorRef) return '';
    if (typeof authorRef === 'object') {
      const obj = authorRef as { _id?: Types.ObjectId | string; id?: string };
      if (obj._id) return obj._id.toString();
      if (obj.id) return obj.id.toString();
    }
    return String(authorRef);
  }

  private static async dispatchReplyNotifications(params: {
    universityId: string;
    callerUserId: string;
    post: any;
    parentReply: any | null;
    replyAuthor: any;
    replyBody: string;
  }): Promise<void> {
    try {
      const { universityId, callerUserId, post, parentReply, replyAuthor, replyBody } = params;
      const postAuthorId = this.extractAuthorIdString(post?.author);
      const parentAuthorId = parentReply
        ? this.extractAuthorIdString(parentReply?.author)
        : '';

      const notifiedUserIds = new Set<string>([callerUserId]);
      const recipientTargets: string[] = [];

      if (parentAuthorId && !notifiedUserIds.has(parentAuthorId)) {
        recipientTargets.push(parentAuthorId);
      }
      if (
        postAuthorId &&
        !notifiedUserIds.has(postAuthorId) &&
        !recipientTargets.includes(postAuthorId)
      ) {
        recipientTargets.push(postAuthorId);
      }

      if (recipientTargets.length === 0) return;

      const userDocs = await User.find({
        _id: { $in: recipientTargets.map((id) => new Types.ObjectId(id)) },
      })
        .select('_id role')
        .lean();

      const roleById = new Map<string, string>();
      userDocs.forEach((u) => roleById.set(u._id.toString(), u.role));

      const actorDisplayName = replyAuthor?.hideNameInForum
        ? 'Anonymous'
        : `${replyAuthor?.firstName || ''} ${replyAuthor?.lastName || ''}`.trim() || 'Someone';
      const snippet = replyBody.trim().slice(0, 90);
      const postIdStr = post._id.toString();

      if (parentAuthorId && !notifiedUserIds.has(parentAuthorId)) {
        notifiedUserIds.add(parentAuthorId);
        await NotificationService.notifyUsers({
          universityId,
          recipientIds: [parentAuthorId],
          actorId: callerUserId,
          type: 'FORUM_REPLY',
          title: 'New Reply to Your Comment',
          message: `${actorDisplayName} replied to your comment on "${post.title}": "${snippet}"`,
          link: buildRoleRoute(roleById.get(parentAuthorId), `forum/${postIdStr}`),
          entityType: 'ForumPost',
          entityId: postIdStr,
        });
      }

      if (postAuthorId && !notifiedUserIds.has(postAuthorId)) {
        notifiedUserIds.add(postAuthorId);
        await NotificationService.notifyUsers({
          universityId,
          recipientIds: [postAuthorId],
          actorId: callerUserId,
          type: 'FORUM_REPLY',
          title: 'New Reply on Your Forum Post',
          message: `${actorDisplayName} replied on "${post.title}": "${snippet}"`,
          link: buildRoleRoute(roleById.get(postAuthorId), `forum/${postIdStr}`),
          entityType: 'ForumPost',
          entityId: postIdStr,
        });
      }
    } catch {
      // Non-blocking: reply creation must never fail due to notification dispatch
    }
  }

  public static async updateReply(
    replyId: string,
    universityId: string,
    callerUserId: string,
    callerRole: string,
    input: UpdateForumReplyInput
  ) {
    if (!Types.ObjectId.isValid(replyId)) {
      throw new AppError('Invalid reply ID format', 400, 'INVALID_ID');
    }

    const reply = await ForumReply.findOne({
      _id: new Types.ObjectId(replyId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!reply) {
      throw new AppError('Forum reply not found', 404, 'NOT_FOUND');
    }

    if (reply.author.toString() !== callerUserId) {
      throw new AppError('Only the original author can edit this reply', 403, 'FORBIDDEN');
    }

    reply.body = input.body;
    reply.editedAt = new Date();
    await reply.save();

    const populated = await ForumReply.findById(reply._id)
      .populate(
        'author',
        'firstName lastName identifier role hideNameInForum isProfilePublic avatarUrl'
      )
      .lean();

    return this.serializeReply(populated, callerUserId, callerRole);
  }

  public static async deleteReply(
    replyId: string,
    universityId: string,
    callerUserId: string,
    callerRole: string
  ) {
    if (!Types.ObjectId.isValid(replyId)) {
      throw new AppError('Invalid reply ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const reply = await ForumReply.findOne({
      _id: new Types.ObjectId(replyId),
      universityId: uniObjId,
    });

    if (!reply) {
      throw new AppError('Forum reply not found', 404, 'NOT_FOUND');
    }

    if (callerRole !== UserRole.ADMIN && reply.author.toString() !== callerUserId) {
      throw new AppError('Only the original author or an admin can delete this reply', 403, 'FORBIDDEN');
    }

    const allReplies = await ForumReply.find({
      postId: reply.postId,
      universityId: uniObjId,
    })
      .select('_id parentReplyId')
      .lean();

    const toDelete = new Set<string>([reply._id.toString()]);
    let added = true;
    while (added) {
      added = false;
      for (const r of allReplies) {
        const idStr = r._id.toString();
        const pStr = r.parentReplyId ? r.parentReplyId.toString() : null;
        if (pStr && toDelete.has(pStr) && !toDelete.has(idStr)) {
          toDelete.add(idStr);
          added = true;
        }
      }
    }

    const deleteIds = Array.from(toDelete).map((id) => new Types.ObjectId(id));
    await ForumReply.deleteMany({ _id: { $in: deleteIds }, universityId: uniObjId });

    const remainingCount = await ForumReply.countDocuments({
      postId: reply.postId,
      universityId: uniObjId,
    });
    await ForumPost.updateOne({ _id: reply.postId }, { $set: { replyCount: remainingCount } });

    return { deletedCount: deleteIds.length, replyCount: remainingCount };
  }

  public static async voteReply(
    replyId: string,
    universityId: string,
    callerUserId: string,
    vote: 'up' | 'down'
  ) {
    return this.applyVoteToggle(ForumReply, replyId, universityId, callerUserId, vote);
  }
}
