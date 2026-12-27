import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import {
  AcademicProgramLevel,
  AcademicProgramStatus,
  CreateAcademicProgramPayload,
  CreateSchemeCoursePayload,
  IAcademicProgram,
  IProgramSchemeResponse,
  ISchemeCourse,
  UpdateAcademicProgramPayload,
  UpdateSchemeCoursePayload,
} from '../types/academicProgram.js';

export const academicProgramService = {
  async listPrograms(params?: {
    level?: AcademicProgramLevel;
    faculty?: string;
    status?: AcademicProgramStatus;
    search?: string;
  }): Promise<IAcademicProgram[]> {
    const response = await apiClient.get<ApiResponse<{ programs: IAcademicProgram[] }>>(
      '/academic-programs',
      { params }
    );
    return response.data.data!.programs;
  },

  async getProgramScheme(programId: string): Promise<IProgramSchemeResponse> {
    const response = await apiClient.get<ApiResponse<IProgramSchemeResponse>>(
      `/academic-programs/${programId}/scheme`
    );
    return response.data.data!;
  },

  async createProgram(payload: CreateAcademicProgramPayload): Promise<IAcademicProgram> {
    const response = await apiClient.post<ApiResponse<{ program: IAcademicProgram }>>(
      '/academic-programs',
      payload
    );
    return response.data.data!.program;
  },

  async updateProgram(
    programId: string,
    payload: UpdateAcademicProgramPayload
  ): Promise<IAcademicProgram> {
    const response = await apiClient.patch<ApiResponse<{ program: IAcademicProgram }>>(
      `/academic-programs/${programId}`,
      payload
    );
    return response.data.data!.program;
  },

  async deleteProgram(programId: string): Promise<void> {
    await apiClient.delete<ApiResponse<null>>(`/academic-programs/${programId}`);
  },

  async addCourse(
    programId: string,
    payload: CreateSchemeCoursePayload
  ): Promise<ISchemeCourse> {
    const response = await apiClient.post<ApiResponse<{ course: ISchemeCourse }>>(
      `/academic-programs/${programId}/courses`,
      payload
    );
    return response.data.data!.course;
  },

  async updateCourse(
    programId: string,
    courseId: string,
    payload: UpdateSchemeCoursePayload
  ): Promise<ISchemeCourse> {
    const response = await apiClient.patch<ApiResponse<{ course: ISchemeCourse }>>(
      `/academic-programs/${programId}/courses/${courseId}`,
      payload
    );
    return response.data.data!.course;
  },

  async deleteCourse(programId: string, courseId: string): Promise<void> {
    await apiClient.delete<ApiResponse<null>>(
      `/academic-programs/${programId}/courses/${courseId}`
    );
  },
};
