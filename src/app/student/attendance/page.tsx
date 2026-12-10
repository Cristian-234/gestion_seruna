import { PersonalQrAttendance } from '@/components/attendance/PersonalQrAttendance';

export default function StudentAttendancePage() {
  return <PersonalQrAttendance endpoint="/api/estudiante/mi-asistencia" />;
}
