export type CalendarEventType = 'TODO' | 'DEADLINE' | 'MEETING' | 'EXAM';
export type CalendarAudience = 'admin' | 'students' | 'teachers' | 'both';

export interface ICalendarEvent {
  _id: string;
  userId: string;
  universityId: string;
  title: string;
  description?: string;
  eventDate: string;
  endTime?: string;
  eventType: CalendarEventType;
  audience: CalendarAudience;
  isCompleted: boolean;
  relatedCourseId?: string;
  relatedWorkspaceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedCalendarItem {
  id: string;
  title: string;
  description?: string;
  eventDate: string;
  endTime?: string;
  eventType: CalendarEventType;
  audience?: CalendarAudience;
  isAdminIssued?: boolean;
  isCompleted: boolean;
  isAutoSynced?: boolean;
  sourceModel?: 'CalendarEvent' | 'Exam' | 'Meeting' | 'Milestone';
  relatedCourseId?: string;
  relatedWorkspaceId?: string;
  courseTitle?: string;
}

export interface CreateCalendarEventPayload {
  title: string;
  description?: string;
  eventDate: string;
  endTime?: string;
  eventType?: CalendarEventType;
  audience?: CalendarAudience;
  isCompleted?: boolean;
  relatedCourseId?: string;
  relatedWorkspaceId?: string;
}

export interface UpdateCalendarEventPayload {
  title?: string;
  description?: string;
  eventDate?: string;
  endTime?: string;
  eventType?: CalendarEventType;
  audience?: CalendarAudience;
  isCompleted?: boolean;
  relatedCourseId?: string;
  relatedWorkspaceId?: string;
}

export interface MonthEventsResponse {
  events: UnifiedCalendarItem[];
  year: number;
  month: number;
}
