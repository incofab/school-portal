import {
  EventType,
  Examable,
  ExamAttempt,
  FaqType,
  Feeable,
  FeeItem,
  InstitutionStatus,
  InstitutionUserStatus,
  InstitutionUserType,
  PartnerUserRole,
  ResultSheetType,
  TermType,
  TransactionType,
  WalletType,
} from './types';

export interface Row {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface AcademicSession extends Row {
  title: string;
  order_index: number;
  is_active: boolean;
  current_term: TermType | null;
}

export interface Faq extends Row {
  name: string;
  code: string;
  type: FaqType;
  description: string;
  description_html: string;
  video_url?: string | null;
  is_active: boolean;
  sort_order?: number | null;
  youtube_video_id?: string | null;
  youtube_embed_url?: string | null;
}

export interface Role extends Row {
  name: string;
  description?: string | null;
  default_permissions_seeded?: boolean;
  permissions?: Permission[];
  permissions_count?: number;
  institution_users_count?: number;
}

export interface Permission extends Row {
  name: string;
}

export interface User extends Row {
  first_name: string;
  last_name: string;
  other_names: string;
  full_name: string;
  phone: string;
  photo: string;
  photo_url: string;
  email: string;
  username: string;
  is_welfare: boolean;
  gender: string;
  wallet: number;
  has_bvn: boolean;
  has_nin: boolean;
  roles?: Role[];
  active_designation_assignments?: DesignationAssignment[];
  partner?: Partner;
  partner_user?: PartnerUser;
  institution_user?: InstitutionUser;
  institution_users?: InstitutionUser[];
  student?: Student;
}

export interface InternalNotification extends Row {
  title: string;
  body?: string;
  action_url?: string;
  type?: string;
  data?: { [key: string]: any };
  sender?: User | InstitutionUser | Partner;
  sender_name?: string;
  reads_count?: number;
  targets_count?: number;
}
export interface InternalNotificationRead extends Row {
  internal_notification_id: number;
  reader_id: number;
  reader_type: string;
  reader: User | InstitutionUser | Partner;
  reader_name?: string;
  read_at: string;
}

export interface ActivityLog extends Row {
  uuid: string;
  institution_id?: number;
  institution_group_id?: number;
  actor_type?: string;
  actor_id?: number;
  actor_name?: string;
  actor_role?: string;
  actor_guard?: string;
  action: string;
  category: string;
  event: string;
  subject_type?: string;
  subject_id?: number;
  subject_name?: string;
  description?: string;
  properties?: { [key: string]: any };
  old_values?: { [key: string]: any };
  new_values?: { [key: string]: any };
  ip_address?: string;
  user_agent?: string;
  route_name?: string;
  url?: string;
  method?: string;
  request_id?: string;
  impersonator_type?: string;
  impersonator_id?: number;
  retention_category: string;
  previous_hash?: string;
  row_hash?: string;
  integrity_verified_at?: string;
  severity: string;
  institution?: Institution;
  institution_group?: InstitutionGroup;
}

export interface NotificationRecipient {
  reader_type: string;
  reader_id: number;
  name: string;
  recipient_type: string;
  is_read: boolean;
  read_at?: string;
}

export interface TokenUser extends Row {
  name: string;
  reference: string;
  email: string;
  phone: string;
}

export interface InstitutionGroup extends Row {
  partner_user_id?: number;
  name: string;
  credit_wallet: number;
  debt_wallet: number;
  loan_limit: number;
  website: string;
  banner: string;
  brand_color?: string;
  status: InstitutionStatus;
  partner?: User;
  // wallet_balance: number;
}
export interface Institution extends Row {
  user_id: number;
  institution_group_id: number;
  uuid: string;
  code: string;
  subtitle: string;
  caption: string;
  website: string;
  name: string;
  photo: string;
  address: string;
  email: string;
  phone: string;
  status: InstitutionStatus;
  initials: string;
  institution_settings?: InstitutionSetting[];
  institution_group: InstitutionGroup;
  classifications?: Classification[];
  courses?: Course[];
  classification_groups?: ClassificationGroup[];
  class_divisions?: ClassDivision[];
}

export interface Funding extends Row {
  institution_group_id: string;
  wallet: WalletType;
  amount: number;
  previous_balance: number;
  new_balance: number;
  remark: string;
  institution_group: InstitutionGroup;
  transaction?: Transaction;
}

export interface Transaction extends InstitutionRow {
  institution_group_id: string;
  wallet: WalletType;
  type: TransactionType;
  reference: string;
  amount: number;
  bbt: number;
  bat: number;
  remark: string;
  transactionable_id: number;
  transactionable_type: string;
  institution_group?: InstitutionGroup;
  institution?: Institution;
}

export interface SchoolActivity extends Row {
  institution_id: string;
  title: string;
  description: string;
  institution: Institution;
}

interface InstitutionRow extends Row {
  institution_id: number;
  institution?: Institution;
  deleted_at?: string;
}

export interface Timetable extends InstitutionRow {
  classification_id: number;
  day: number;
  start_time: string;
  end_time: string;
  actionable_type: string;
  actionable_id: number;
  actionable: Course | SchoolActivity;
  timetable_coordinators: TimetableCoordinator[];
}

export interface TimetableCoordinator extends InstitutionRow {
  institution_user_id: number;
  timetable_id: number;
  institution_user?: InstitutionUser;
  timetable?: Timetable;
}

export interface Withdrawal extends InstitutionRow {
  amount: number;
  status: string;
  bank_account?: BankAccount;
  payout?: Payout;
  withdrawable?: Partner | InstitutionGroup;
  paid_at: string;
  remark: string;
}

export interface Payout extends InstitutionRow {
  payoutable_type: string;
  payoutable_id: number;
  purpose: string;
  merchant: string;
  status?: string;
  merchant_status?: string;
  reference: string;
  batch_reference?: string;
  provider_reference?: string;
  amount: number;
  currency: string;
  is_processing: boolean;
  attempt_count: number;
  attempted_at?: string;
  completed_at?: string;
  provider_response?: Record<string, unknown>;
  note?: string;
}

export interface Partner extends InstitutionRow {
  user_id: number;
  name: string;
  user?: User;
  users?: User[];
  admin_users?: User[];
  partner_users?: PartnerUser[];
  partner_users_count?: number;
  commission: number;
  referral_id: number;
  referral?: Partner;
  referral_commission: number;
  wallet: number;
}

export interface PartnerUser extends InstitutionRow {
  partner_id: number;
  user_id: number;
  role: PartnerUserRole;
  partner?: Partner;
  user?: User;
}

export interface Commission extends InstitutionRow {
  institution_group: InstitutionGroup;
  partner?: Partner;
  commissionable_id?: number;
  commissionable_type?: string;
  commissionable?: Transaction;
  amount: number;
}

export interface BankAccount extends InstitutionRow {
  bank_code: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  valid_withdrawals_count: number;
  withdrawals_count: number;
  is_primary: boolean;
}

export interface InstitutionUser extends InstitutionRow {
  user_id: number;
  type: InstitutionUserType;
  /** @deprecated Use type instead. */
  role: InstitutionUserType;
  status: InstitutionUserStatus;
  status_message: string;
  user?: User;
  student?: Student;
  institution?: Institution;
  roles?: Role[];
  attendance_status?: {
    checked_in: boolean;
    checked_out: boolean;
  };
}

export interface SalaryType extends InstitutionRow {
  title: string;
  description: string;
  type: string;
  parent_id: number;
  percentage: number;

  parent?: SalaryType;
}

export interface PayrollAdjustmentType extends InstitutionRow {
  title: string;
  description: string;
  type: string;
  parent_id: number;
  percentage: string;

  parent?: SalaryType;
}

export interface Salary extends InstitutionRow {
  institution_user_id: number;
  salary_type_id: number;
  amount: number;
  description?: string;

  institution_user?: InstitutionUser;
  salary_type?: SalaryType;
}

export interface PayrollAdjustment extends InstitutionRow {
  institution_user_id: number;
  payroll_adjustment_type_id: number;
  amount: number;
  // month: string;
  // year: number;
  description?: string;

  institution_user?: InstitutionUser;
  payroll_adjustment_type?: PayrollAdjustmentType;
  salary_type?: SalaryType;
  payroll_summary?: PayrollSummary;
}

export interface PayrollSummary extends InstitutionRow {
  amount: number;
  total_tax: number;
  total_deduction: number;
  total_bonuses: number;
  month: string;
  year: number;
  evaluated_at?: string;
  payrolls_count?: number;
}

export interface Payroll extends InstitutionRow {
  institution_user_id: number;
  tax: number;
  net_salary: number;
  total_deductions: number;
  total_bonuses: number;
  gross_salary: number;
  payroll_summary_id: number;
  meta?: {
    salaries: {
      type: TransactionType;
      amount: number;
      title: string;
    }[];
    adjustments: {
      type: TransactionType;
      amount: number;
      title: string;
    }[];
  };
  institution_user?: InstitutionUser;
  payroll_summary?: PayrollSummary;
}

export interface Attendance extends InstitutionRow {
  // institution_id: number;
  institution_staff_user_id: number;
  institution_user_id: number;
  institution_user: InstitutionUser;
  staff_user?: InstitutionUser;
  remark: string;
  signed_in_at: string;
  signed_out_at: string;
}

export interface Classification extends InstitutionRow {
  title: string;
  order: number;
  description: string;
  has_equal_subjects: boolean;
  form_teacher_id: number;
  form_teacher?: User;
  classification_group_id: number;
  classification_group?: ClassificationGroup;
  students_count: number;
}

export interface Designation extends InstitutionRow {
  title: string;
  description?: string | null;
  is_for_students: boolean;
  scope: 'institution' | 'classification';
  max_holders: number;
  is_active: boolean;
  eligible_classes?: Classification[];
  current_assignment_count?: number;
}

export interface DesignationAssignment extends InstitutionRow {
  designation_id: number;
  institution_user_id: number;
  classification_id?: number | null;
  academic_session_id: number;
  assigned_at: string;
  ended_at?: string | null;
  note?: string | null;
  designation?: Designation;
  institution_user?: InstitutionUser;
  classification?: Classification;
  academic_session?: AcademicSession;
}

export interface CertificatePlaceholder {
  key: string;
  label: string;
  source: string;
  required: boolean;
  type: string;
}

export interface CertificateTemplate extends Row {
  slug: string;
  name: string;
  template_path: string;
  description?: string | null;
  placeholders: CertificatePlaceholder[];
  is_active: boolean;
  certificate_types?: CertificateType[] | null;
  certificate_types_count?: number;
}

export interface CertificateType extends InstitutionRow {
  certificate_template_id: number;
  name: string;
  institution_name: string;
  logo_url?: string | null;
  primary_color: string;
  custom_values?: Record<string, string | null> | null;
  is_active: boolean;
  template?: CertificateTemplate | null;
  certificates?: Certificate[] | null;
  certificates_count?: number;
  batches?: CertificateBatch[] | null;
  batches_count?: number;
}

export interface CertificateBatch extends InstitutionRow {
  certificate_type_id: number;
  created_by_institution_user_id: number;
  name: string;
  citation?: string | null;
  issued_on: string;
  academic_session_id?: number | null;
  classification_id?: number | null;
  signatory_name?: string | null;
  signatory_title?: string | null;
  status: string;
  certificates_count?: number;
  certificate_type?: CertificateType | null;
  certificates?: Certificate[] | null;
  created_by?: InstitutionUser | null;
  academic_session?: AcademicSession | null;
  classification?: Classification | null;
}

export interface CertificateRenderData {
  certificate_type_name?: string;
  template_name?: string;
  template_path?: string;
  institution_name?: string;
  institution_logo?: string | null;
  primary_color?: string;
  custom_values?: Record<string, string | null>;
  recipient_type?: string;
  recipient_name?: string;
  academic_session?: string | null;
  classification?: string | null;
}

export interface Certificate extends InstitutionRow {
  certificate_type_id: number;
  certificate_batch_id?: number | null;
  institution_user_id: number;
  issued_by_institution_user_id: number;
  reference_code: string;
  citation?: string | null;
  issued_on: string;
  academic_session_id?: number | null;
  classification_id?: number | null;
  signatory_name?: string | null;
  signatory_title?: string | null;
  render_data?: CertificateRenderData | null;
  status: string;
  revoked_at?: string | null;
  revocation_reason?: string | null;
  recipient?: InstitutionUser | null;
  certificate_type?: CertificateType | null;
  batch?: CertificateBatch | null;
  issued_by?: InstitutionUser | null;
  academic_session?: AcademicSession | null;
  classification?: Classification | null;
}

export interface ClassificationGroup extends InstitutionRow {
  title: string;
  order: number;
  head_of_school_title: string;
  head_of_class_title: string;
  student_title: string;
  classifications_count?: number;
  show_class_group_position: boolean;
}

export interface ResultSheetTemplate extends Row {
  name: string;
  slug: string;
  term: TermType | null;
  result_type: ResultSheetType;
}

export interface ClassDivision extends InstitutionRow {
  title: string;
  result_template?: string | null;
  classifications?: Classification[];
}

export interface LiveClass extends InstitutionRow {
  title: string;
  meet_url: string;
  teacher_user_id: number;
  liveable_id: number;
  liveable_type: string;
  starts_at?: string;
  ends_at?: string;
  is_active: boolean;
  teacher?: User;
  liveable?: Classification | ClassificationGroup | ClassDivision;
}

export interface StudentClassMovement extends InstitutionRow {
  user_id: number;
  source_classification_id: number;
  destination_classification_id: number;
  academic_session_id: number;
  student_id: number;
  reverted_at?: string;
  revert_reference_id?: number;
  term: string;
  batch_no: string;
  reason: string;
  note: string;
  source_class?: Classification;
  destination_class?: Classification;
  student?: Student;
  user?: User;
  academic_session?: AcademicSession;
  revert_reference?: StudentClassMovement;
}

export enum OptionLetter {
  A = 'a',
  B = 'b',
  C = 'c',
  D = 'd',
}

export interface PracticeQuestion {
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  answer: string;
  // [OptionLetter]: string;
}

export interface TopicPracticeSummary extends InstitutionRow {
  student_id: number;
  classification_id: number;
  course_id: number;
  topic_id: number;
  attempts_count: number;
  latest_score: number;
  latest_questions_count: number;
  latest_percentage: number;
  best_score: number;
  best_questions_count: number;
  best_percentage: number;
  last_generated_at?: string;
  last_submitted_at?: string;
  student?: Student;
  classification?: Classification;
  course?: Course;
  topic?: Topic;
  attempts?: TopicPracticeAttempt[];
}

export interface TopicPracticeAttempt extends InstitutionRow {
  topic_practice_summary_id: number;
  student_id: number;
  classification_id: number;
  course_id: number;
  topic_id: number;
  attempt_number: number;
  questions: PracticeQuestion[];
  answers?: Record<number, string>;
  score: number;
  questions_count: number;
  answered_questions_count: number;
  percentage: number;
  submitted_at?: string;
  course?: Course;
  topic?: Topic;
}

export interface Course extends InstitutionRow {
  title: string;
  code: string;
  order: number;
  category: string;
  description: string;
  sessions: CourseSession[];

  topics?: Topic[];
}

export interface Student extends Row {
  institution_user_id: number;
  user_id: number;
  classification_id: number;
  code: string;
  full_code: string;
  guardian_phone: string;
  classification?: Classification;
  user?: User;
  institution_user?: InstitutionUser;
  course_results?: CourseResult[];
  guardian?: User;
  practice_summary?: TopicPracticeSummary;
  active_designation_assignments?: DesignationAssignment[];
}

export interface CourseResult extends InstitutionRow {
  student_id: number;
  teacher_user_id: number;
  course_id: number;
  classification_id: number;
  academic_session_id: number;
  term: TermType;
  // first_assessment: number;
  // second_assessment: number;
  exam: number;
  result: number;
  position: number;
  grade: string;
  remark: string;
  for_mid_term: boolean;
  assessment_values: { [key: string]: number | string };
  teacher?: User;
  student?: Student;
  course?: Course;
  classification?: Classification;
  academic_session?: AcademicSession;
}

export interface CourseResultInfo extends InstitutionRow {
  course_id: number;
  classification_id: number;
  academic_session_id: number;
  term: TermType;
  total_score: number;
  max_obtainable_score: number;
  max_score: number;
  min_score: number;
  for_mid_term: boolean;
  average: number;
  course?: Course;
  classification?: Classification;
  academic_session?: AcademicSession;
}

export interface ClassResultInfo extends InstitutionRow {
  classification_id: number;
  academic_session_id: number;
  term: TermType;
  num_of_students: number;
  num_of_courses: number;
  total_score: number;
  max_obtainable_score: number;
  for_mid_term: boolean;
  max_score: number;
  min_score: number;
  average: number;
  is_locked: boolean;
  whatsapp_message_count?: number;
  next_term_resumption_date: string;
  classification?: Classification;
  academic_session?: AcademicSession;
}

export interface TermResult extends InstitutionRow {
  student_id: number;
  classification_id: number;
  academic_session_id: number;
  term: TermType;
  is_activated: boolean;
  total_score: number;
  position: number;
  average: number;
  remark: string;
  for_mid_term: boolean;
  teacher_comment: string;
  principal_comment: string;
  general_comment: string;
  height: number;
  weight: number;
  attendance_count: number;
  class_group_position: number;
  learning_evaluation: { [key: string]: string };
  student?: Student;
  classification?: Classification;
  academic_session?: AcademicSession;
}

export interface TermDayReason {
  date: string;
  reason: string;
}

export interface TermDetail extends InstitutionRow {
  academic_session_id: number;
  term: TermType;
  start_date?: string;
  end_date?: string;
  next_term_resumption_date?: string;
  expected_attendance_count?: number;
  inactive_weekdays?: number[];
  special_active_days?: TermDayReason[];
  inactive_days?: TermDayReason[];
  result_exam_mode?: string;
  for_mid_term: boolean;
  academic_session?: AcademicSession;
}

export interface PinGenerator extends InstitutionRow {
  user_id: number;
  num_of_pins: number;
  reference: string;
  comment: string;
  user?: User;
}

export interface Pin extends InstitutionRow {
  pin: string;
  used_at: string;
  term_result_id: number;
  pin_generator_id: number;
  student_id: number;
  academic_session_id: number;
  term: string;
  term_result?: TermResult;
  pin_generator: PinGenerator;
  student?: Student;
  academic_session?: AcademicSession;
}

export interface SessionResult extends InstitutionRow {
  student_id: number;
  classification_id: number;
  academic_session_id: number;
  result: number;
  average: number;
  position: number;
  result_max: number;
  grade: string;
  remark: string;
  classification?: Classification;
  academic_session?: AcademicSession;
  student?: Student;
}

export interface CourseTeacher extends Row {
  course_id: number;
  user_id: number;
  classification_id: number;
  course?: Course;
  user?: User;
  classification?: Classification;
  course_results?: CourseResult[];
}

export interface Fee extends InstitutionRow {
  title: string;
  amount: number;
  payment_interval: string;
  term?: string;
  academic_session_id?: number;
  fee_items?: FeeItem[];
  academic_session?: AcademicSession;
  fee_categories: FeeCategory[];
}

export interface Expense extends InstitutionRow {
  title: string;
  description: string;
  amount: number;
  academic_session_id?: number;
  term?: string;
  expense_date: string;
  expense_category_id: number;
  created_by: number;

  academic_session?: AcademicSession;
  expense_category: ExpenseCategory;
  institution_user?: InstitutionUser;
}

export interface ExpenseCategory extends InstitutionRow {
  title: string;
  description: string;
}

export interface FeeCategory extends InstitutionRow {
  fee_id: number;
  feeable_type: string;
  feeable_id: number;
  fee?: Fee;
  feeable?: Feeable;
}

export interface Receipt extends InstitutionRow {
  user_id: number;
  fee_id: number;
  academic_session_id?: number;
  term?: string;
  amount: number;
  amount_paid: number;
  amount_remaining: number;
  status?: string;
  academic_session: AcademicSession;
  fee_payments?: FeePayment[];
  user?: User;
  fee?: Fee;
}

export interface FeePayment extends InstitutionRow {
  fee_id: number;
  receipt_id: number;
  amount: number;
  confirmed_by_user_id?: number;
  method?: string;
  reference?: string;
  fee?: Fee;
  receipt?: Receipt;
  confirmed_by?: User;
  payable_type: string;
  payable_id: number;
  payable?: User;
}

export type FeeCollectionStatus = 'paid' | 'partial' | 'unpaid';

export interface FeeCollectionStudent {
  student: Student;
  amount_expected: number;
  amount_paid: number;
  amount_remaining: number;
  status: FeeCollectionStatus;
}

export interface FeeCollectionSummary {
  total_students: number;
  paid: number;
  partial: number;
  unpaid: number;
  amount_expected: number;
  amount_paid: number;
  amount_remaining: number;
}

export interface ManualPayment extends InstitutionRow {
  user_id?: number;
  bank_account_id?: number;
  payable_type?: string;
  payable_id?: number;
  paymentable_type?: string;
  paymentable_id?: number;
  reference: string;
  amount: number;
  purpose: string;
  method?: string;
  status: string;
  depositor_name?: string;
  proof_url?: string;
  paid_at?: string;
  reviewed_at?: string;
  processed_at?: string;
  review_note?: string;
  payload?: {
    note?: string;
  };
  user?: User;
  payable?: User;
  paymentable?: Fee | AdmissionForm;
  bank_account?: BankAccount;
  confirmed_by?: User;
  rejected_by?: User;
}

export interface PaymentReference extends InstitutionRow {
  user_id?: number;
  payable_type?: string;
  payable_id?: number;
  paymentable_type?: string;
  paymentable_id?: number;
  reference: string;
  amount: number;
  charges: number;
  merchant: string;
  method?: string;
  purpose: string;
  status: string;
  processed_at?: string;
  can_verify: boolean;
  payer_name?: string;
  purpose_details?: string;
  meta_summary?: { [key: string]: string | number | boolean | null };
  user?: User;
  institution?: Institution;
}

export interface InstitutionSetting extends InstitutionRow {
  key: string;
  value: string | any;
  display_name: string;
  type: string;
}

export interface AdmissionApplication extends InstitutionRow {
  first_name: string;
  last_name: string;
  other_names: string;
  name: string;
  application_no: string;
  phone: string;
  photo?: string;
  photo_url: string;
  email: string;
  gender: string;
  address: string;
  previous_school_attended: string;
  dob: string;
  nationality: string;
  religion: string;
  reference: string;
  lga: string;
  state: string;
  intended_class_of_admission: string;
  admission_status: string;
  admission_form_id?: number;
  admission_form?: AdmissionForm;
  application_guardians?: ApplicationGuardian[];
}

export interface AdmissionForm extends InstitutionRow {
  title: string;
  description: string;
  price: number;
  is_published: boolean;
  term?: string;
  academic_session_id?: number;
  academic_session?: AcademicSession;
}

export interface VacancyPost extends InstitutionRow {
  title: string;
  department?: string;
  employment_type: string;
  location?: string;
  summary?: string;
  description: string;
  requirements?: string;
  responsibilities?: string;
  salary_range?: string;
  positions_available: number;
  application_deadline?: string;
  is_published: boolean;
  recruitment_applications_count?: number;
}

export interface RecruitmentApplication extends InstitutionRow {
  vacancy_post_id: number;
  application_no: string;
  reference: string;
  first_name: string;
  last_name: string;
  other_names?: string;
  name: string;
  email: string;
  phone: string;
  current_role?: string;
  years_of_experience?: number;
  highest_qualification?: string;
  cv_url?: string;
  cover_letter?: string;
  cover_letter_url?: string;
  portfolio_url?: string;
  available_from?: string;
  status: string;
  review_note?: string;
  vacancy_post?: VacancyPost;
}

export interface ApplicationGuardian extends Row {
  first_name: string;
  last_name: string;
  other_names: string;
  phone: string;
  email: string;
  relationship: string;
}

export interface Assessment extends InstitutionRow {
  title: string;
  raw_title: string;
  result_key: string;
  description: number;
  max?: number;
  term: string;
  for_mid_term: boolean;
  depends_on: string;
  classifications?: Classification[];
}

export interface LearningEvaluationDomain extends InstitutionRow {
  title: string;
  type: string;
  max: number;
}

export interface LearningEvaluation extends InstitutionRow {
  learning_evaluation_domain_id: number;
  title: string;
  learning_evaluation_domain?: LearningEvaluationDomain;
}

export interface ResultCommentTemplate extends InstitutionRow {
  comment: string;
  comment_2: string;
  grade: string;
  grade_label: string;
  type: string;
  min: number;
  max: number;
  classifications?: Classification[];
}

export interface ResultPublication extends InstitutionRow {
  institution_group_id: number;
  academic_session_id: number;
  staff_user_id: number;
  term: string;
  payment_structure: string;
  num_of_results: number;
  institution_group?: InstitutionGroup;
  academic_session?: AcademicSession;
  staff?: User;
  transactions?: Transaction[];
}

export interface GuardianStudent extends InstitutionRow {
  guardian_user_id: number;
  student_id: number;
  relationship: string;
  guardian?: User;
  student?: Student;
}

export interface Association extends InstitutionRow {
  title: string;
  description: string;
}

export interface UserAssociation extends InstitutionRow {
  institution_user_id: number;
  association_id: number;
  institution_user?: InstitutionUser;
  association?: Association;
}

export interface RegistrationRequest extends Row {
  partner_user_id: number;
  reference: string;
  data: { [key: string]: string };
  institution_registered_at: string;
  institution_group_registered_at: string;
  partner: User;
}

export interface PartnerRegistrationRequest extends Row {
  first_name: string;
  last_name: string;
  other_names: string;
  phone: string;
  email: string;
  username: string;
  gender: string;
  password: string;
  referral?: Partner;
}

export interface Question extends InstitutionRow {
  question_no: number;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
  answer: string;
  answer_meta: string;
}

export interface TheoryQuestion extends InstitutionRow {
  courseable_type: string;
  courseable_id: number;
  question_no: number;
  question_sub_number?: string | null;
  question: string;
  marks: number;
  answer: string;
  marking_scheme?: string | null;
}

export interface CourseSession extends InstitutionRow {
  course_id: number;
  session: string;
  category: string;
  general_instruction: string;
  course?: Course;
  questions?: Question[];
  theory_questions?: TheoryQuestion[];
  instructions?: Instruction[];
  passages?: Passage[];
}

export interface Passage extends InstitutionRow {
  from: number;
  to: number;
  passage: string;
  courseable_type: string;
  courseable_id: number;
}

export interface Instruction extends InstitutionRow {
  from: number;
  to: number;
  instruction: string;
  courseable_type: string;
  courseable_id: number;
}

export interface Event extends InstitutionRow {
  title: string;
  description: string;
  duration: number;
  status: string;
  code?: string;
  starts_at: string;
  transferred_at?: string;
  expires_at?: string;
  friendly_start_date: string;
  num_of_subjects: number;
  show_corrections: boolean;
  type: EventType;
  academic_session_id?: number;
  term?: TermType;
  week_number?: string | null;
  classification_id?: number;
  classification_group_id?: number;
  class_division_id?: number;
  event_courseables?: EventCourseable[];
  event_courseables_count?: number;
  exams?: Exam[];
  classification?: Classification;
  classification_group?: ClassificationGroup;
  class_division?: ClassDivision;
}

export interface Assignment extends InstitutionRow {
  status: string;
  starts_at: string;
  expires_at: string;
  max_score: number;
  content: string;
  course_id: number;
  institution_user_id: number;
  user?: User;
  course?: Course;
  institution_user?: InstitutionUser;
  assignment_classifications?: AssignmentClassification[];
  classifications?: Classification[];
}

export interface AssignmentClassification extends InstitutionRow {
  assignment_id: number;
  classification_id: number;
  assignment?: Assignment;
  classification?: Classification;
}

export interface Library extends InstitutionRow {
  institution_user_id: number;
  academic_session_id?: number;
  course_id?: number;
  term?: TermType;
  title: string;
  material_type: string;
  source_type: 'upload' | 'external';
  description?: string;
  is_public: boolean;
  is_published: boolean;
  external_url?: string;
  file_url?: string;
  file_path?: string;
  file_name?: string;
  file_mime_type?: string;
  file_extension?: string;
  file_size?: number;
  file_size_label?: string;
  access_url?: string;
  source_label?: string;
  published_at?: string;
  course?: Course;
  classifications?: Classification[];
  institution_user?: InstitutionUser;
  media?: Media[];
}

export interface Todo {
  count: number;
  route: string;
  label: string;
}

export interface Topic extends InstitutionRow {
  title: string;
  description: string;
  course_id: string;
  institution_group_id?: number;
  classification_group_id: number;
  parent_topic_id?: number;

  classification?: Classification;
  course?: Course;
  classification_group?: ClassificationGroup;
  parent_topic?: Topic;
  practice_summary?: TopicPracticeSummary;

  scheme_of_works?: SchemeOfWork[];
}

export interface SchemeOfWork extends InstitutionRow {
  term: string;
  topic_id: number;
  week_number: number;
  learning_objectives: string;
  resources: string;
  institution_group_id: number;
  institution_id: number;

  topic?: Topic;
  lesson_plans?: LessonPlan[];
}

export interface LessonPlan extends InstitutionRow {
  objective: string;
  activities: string;
  content: string;
  institution_group_id: number;
  institution_id: number;
  scheme_of_work_id: number;
  teacher_user_id: number | null;

  teacher?: User;
  lesson_note?: LessonNote;
  scheme_of_work?: SchemeOfWork;
  media?: Media[];
}

export interface LessonNote extends InstitutionRow {
  title: string;
  content: string;
  status: string;
  classification_group_id: string;
  institution_group_id: string;
  topic_id: number;

  course?: Course;
  classification?: Classification;
  teacher_user_id: number | null;
  teacher?: User;
  lesson_plan?: LessonPlan;
  media?: Media[];
}

export interface Media extends Row {
  institution_id?: number | null;
  collection_name: string;
  disk: string;
  directory?: string | null;
  path: string;
  filename: string;
  original_name?: string | null;
  extension?: string | null;
  mime_type?: string | null;
  size?: number | null;
  kind: string;
  visibility: string;
  status: string;
  url: string;
}

export interface Note extends InstitutionRow {
  title: string;
  content: string;
  status: string;
}

export interface AssignmentSubmission extends InstitutionRow {
  assignment_id: number;
  student_id: number;
  answer: string;
  attachments?: Attachment[];
  score?: number;
  remark?: string;
  assignment: Assignment;
  student?: Student;
}

export interface Attachment extends InstitutionRow {
  attachment: string;
}

export interface EventCourseable extends Row {
  event_id: number;
  courseable_type: string;
  courseable_id: number;
  status: string;
  event?: Event;
  courseable?: CourseSession;
}

export interface Exam extends InstitutionRow {
  event_id: number;
  student_id: number;
  external_reference: string;
  exam_no: string;
  time_remaining: number;
  start_time: string;
  pause_time: string;
  end_time: string;
  score: number;
  num_of_questions: number;
  status: string;
  theory_score: number;
  theory_max_score: number;
  theory_evaluated: boolean;
  examable_type: string;
  examable_id: number;
  examable: Examable;
  event?: Event;
  exam_courseables?: ExamCourseable[];
  attempts: ExamAttempt;
}

export interface ExamCourseable extends Row {
  exam_id: number;
  courseable_type: string;
  courseable_id: number;
  status: string;
  score: number;
  num_of_questions: number;
  theory_score: number;
  theory_max_score: number;
  theory_num_of_questions: number;
  theory_question_scores?: Record<string | number, number> | null;
  theory_evaluated: boolean;
  exam?: Exam;
  courseable?: CourseSession;
}

export interface Billing extends Row {
  type: string;
  institution_group_id: string;
  payment_structure: string;
  amount: number;
  partner_commission: number;
  institution_group: InstitutionGroup;
}

export interface FeesToPay extends Row {
  amount_paid: number;
  amount_remaining: number;
  title: string;
  is_part_payment: boolean;
}

export interface FeeSummary extends Row {
  // receipt_type: ReceiptType;
  fees_to_pay: FeesToPay;
  total_amount_to_pay: number;
  total_amount_of_the_receipt_type: number;
}

export interface Message extends InstitutionRow {
  sender_user_id: number;
  subject?: string;
  body: string;
  channel: string;
  recipient_category: string;
  status: string;
  sent_at: string;
  meta?: string;
  messageable_type?: string;
  messageable_id?: number;
  messageable?: User | Institution;
  sender?: User;
  recipients?: MessageRecipient[];
}

export interface MessageRecipient extends InstitutionRow {
  message_id: number;
  recipient_contact: string;
  recipient_type?: string;
  recipient_id?: number;
  recipient: string;
  message?: Message;
}

export interface ChatThreadSummary {
  id: number;
  type: string;
  title: string;
  subtitle: string;
  photo_url?: string | null;
  last_message_preview?: string | null;
  last_message_at?: string | null;
  has_unread: boolean;
}

export interface ChatThreadMessage {
  id: number;
  body: string;
  created_at: string;
  is_mine: boolean;
  sender: {
    id?: number;
    full_name?: string;
    photo_url?: string;
    role?: string;
  };
}

export interface ChatThreadDetail {
  id: number;
  type: string;
  title: string;
  subtitle: string;
  photo_url?: string | null;
  profile_url?: string | null;
  messages: ChatThreadMessage[];
}

export interface ChatComposerTarget {
  value?: string | number;
  label: string;
  description: string;
  photo_url?: string;
}

export interface ChatComposerOptions {
  canDirectMessageStaff: boolean;
  directMessageTargetLabel?: string;
  institutionTarget: ChatComposerTarget;
  roleTargets: Role[];
  staffTargets: ChatComposerTarget[];
}

export interface AiAssistantMessage {
  id: string;
  role: 'user' | 'assistant' | string;
  content: string;
  created_at?: string | null;
  grounded?: boolean;
  sources?: AiAssistantSource[];
  clarification?: AiAssistantClarification | null;
  tools?: AiAssistantToolObservation[];
  action?: AiAssistantAction | null;
  feedback?: AiAssistantFeedback | null;
  links?: {
    feedback: string;
  };
  memory?: {
    topic?: string | null;
    entities?: Record<string, string>;
    correction?: boolean;
    topic_changed?: boolean;
  } | null;
}

export interface AiAssistantFeedback {
  rating: 'helpful' | 'not_helpful' | string;
  note?: string | null;
  recorded_at?: string | null;
}

export interface AiAssistantAction {
  id: string;
  tool: string;
  status: 'pending' | 'executed' | 'failed' | 'cancelled' | string;
  idempotency_key?: string;
  confirmation_token?: string;
  preview?: {
    title?: string;
    summary?: string;
    changes?: Record<string, unknown>;
  };
  result?: {
    ok?: boolean;
    message?: string;
    data?: Record<string, unknown>;
    meta?: Record<string, unknown>;
  } | null;
  links?: {
    confirm: string;
    cancel: string;
  };
}

export interface AiAssistantClarification {
  question: string;
  required: string[];
  topic: string;
}

export interface AiAssistantToolObservation {
  name: string;
  arguments?: Record<string, unknown>;
  result: {
    ok: boolean;
    message: string;
    data?: Record<string, unknown>;
    meta?: Record<string, unknown>;
  };
}

export interface AiAssistantSource {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  score?: number;
  url?: string | null;
}

export interface AiAssistantConversationLinks {
  self: string;
  messages: string;
  update: string;
  archive: string;
  delete: string;
}

export interface AiAssistantConversationSummary {
  id: string;
  title: string;
  updated_at?: string | null;
  archived_at?: string | null;
  topic?: string | null;
  links: AiAssistantConversationLinks;
}

export interface AiAssistantConversation
  extends AiAssistantConversationSummary {
  memory?: {
    summary?: string | null;
    summary_updated_at?: string | null;
    entities?: Record<string, string>;
  };
  messages: AiAssistantMessage[];
}

export interface ReservedAccount extends Row {
  reservable_id: number;
  reservable_type: string;
  bank_name: string;
  bank_code?: string;
  account_name: string;
  account_number: string;
  reference: string;
  reservable?: User;
}

export interface Bank extends Row {
  country_code: string;
  bank_name: string;
  bank_code?: string;
  status?: string;
  support_account_verification?: boolean;
}
