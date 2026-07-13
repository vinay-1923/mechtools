import { api } from './client';
import { DutyLog, Visit, Paginated } from '../types';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export const gpsApi = {
  startDuty: (point: GeoPoint) => api.post<DutyLog>('/gps/duty/start', point),
  endDuty: (point: GeoPoint) => api.post<DutyLog>('/gps/duty/end', point),
  dutyHistory: (params: { page?: number; limit?: number }) =>
    api.get<Paginated<DutyLog>>('/gps/duty/history', params),
  ping: (point: GeoPoint) => api.post<void>('/gps/ping', point),
  checkIn: (input: GeoPoint & { customerId: string; notes?: string }) =>
    api.post<Visit>('/gps/visits/check-in', input),
  checkOut: (visitId: string, input: GeoPoint & { notes?: string }) =>
    api.post<Visit>(`/gps/visits/${visitId}/check-out`, input),
  visits: (params: { page?: number; limit?: number; customerId?: string }) =>
    api.get<Paginated<Visit>>('/gps/visits', params),
};
