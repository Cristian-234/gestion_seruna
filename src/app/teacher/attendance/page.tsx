import { PersonalQrAttendance } from '@/components/attendance/PersonalQrAttendance';

export default function TeacherAttendancePage() {
  return <PersonalQrAttendance endpoint="/api/docente/mi-asistencia" />;
}
