// import { useColorModeValue } from '@chakra-ui/react';
import { MultiValue } from 'react-select';
import {
  AdmissionApplication,
  Classification,
  ClassificationGroup,
  Institution,
  RecruitmentApplication,
  Student,
  TokenUser,
  User,
} from './models';

export type Nullable<T> = T | null;
export type KeyValue<T = string> = { [key: string]: T };
export type GenericUser =
  | TokenUser
  | User
  | Student
  | AdmissionApplication
  | RecruitmentApplication;
export type Feeable =
  | Classification
  | ClassificationGroup
  | Institution
  | Student;
export type Examable = GenericUser;
export type SelectValue =
  | number
  | string
  | SelectOptionType<number | string>
  | MultiValue<SelectOptionType<number | string>>
  | null
  | undefined;

export const BvnNinReminderMessage =
  'You need to update your NIN or BVN to get your Bank Account Information. With this Account, you will be able to pay fees and other payments from the comfort of your home';

// export const bgWhite = useColorModeValue('white', 'gray.900');
// export const bgBrand = useColorModeValue('brand.50', 'gray.800');
// export const bgGreen = useColorModeValue('green.50', 'gray.800');

export interface PaginationResponse<T> {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  first_page_url: string;
  last_page_url: string;
  next_page_url: string;
  prev_page_url: string;
  path: string;
  from: number;
  to: number;
  data: T[];
}

export interface Message {
  error: string;
  success: string;
}

export enum ManagerRole {
  ManagerAdmin = 'manager-admin',
  Partner = 'partner',
}

export enum FaqType {
  Faq = 'faq',
  KnowledgeBase = 'knowledge_base',
}

export enum PartnerUserRole {
  Admin = 'admin',
  Staff = 'staff',
}

export enum NotificationChannelsType {
  Email = 'email',
  Sms = 'sms',
  Whatsapp = 'whatsapp',
}

export enum NotificationReceiversType {
  AllClasses = 'all-classes',
  SpecificClass = 'specific-class',
}

export enum InstitutionUserType {
  Admin = 'admin',
  Student = 'student',
  Accountant = 'accountant',
  Teacher = 'teacher',
  Alumni = 'alumni',
  Guardian = 'guardian',
  Others = 'others',
}

export const staffTypes = [
  InstitutionUserType.Admin,
  InstitutionUserType.Teacher,
  InstitutionUserType.Accountant,
  InstitutionUserType.Others,
];

export const studentTypes = [
  InstitutionUserType.Student,
  InstitutionUserType.Alumni,
];

export const studentAndGuardianTypes = [
  InstitutionUserType.Student,
  InstitutionUserType.Alumni,
  InstitutionUserType.Guardian,
];

export enum ChatThreadType {
  DirectUser = 'direct-user',
  Institution = 'institution',
  Role = 'role',
}

export enum UserRoleType {
  Admin = 'admin',
  Student = 'student',
  Alumni = 'alumni',
}

export enum TermType {
  First = 'first',
  Second = 'second',
  Third = 'third',
}

export enum WalletType {
  Credit = 'credit',
  Debt = 'debt',
}

export enum TransactionType {
  Credit = 'credit',
  Debit = 'debit',
}

export enum FullTermType {
  FirstMid = 'first-mid',
  First = 'first',
  SecondMid = 'second-mid',
  Second = 'second',
  ThirdMid = 'third-mid',
  Third = 'third',
}

export enum Gender {
  Male = 'male',
  Female = 'female',
}

export enum WeekDay {
  Monday = '0',
  Tuesday = '1',
  Wednesday = '2',
  Thursday = '3',
  Friday = '4',
  Saturday = '5',
  Sunday = '6',
}

export enum YearMonth {
  January = 'january',
  February = 'february',
  March = 'march',
  April = 'april',
  May = 'may',
  June = 'june',
  July = 'july',
  August = 'august',
  September = 'september',
  October = 'october',
  November = 'november',
  December = 'december',
}

export enum Attendance {
  In = 'in',
  Out = 'out',
}

export enum PaymentMethod {
  Wallet = 'wallet',
  Card = 'card',
  Bank = 'bank',
}

export enum ReceiptStatus {
  Paid = 'paid',
  Partial = 'partial',
}

export enum GuardianRelationship {
  Parent = 'parent',
  Sibling = 'sibling',
  Guardian = 'guardian',
  Nibling = 'nibling',
  Pibling = 'pibling',
}

export enum LearningEvaluationDomainType {
  Text = 'text',
  Number = 'number',
  YesOrNo = 'yes-or-no',
}

export interface SelectOptionType<T = string> {
  label: string;
  value: T;
}

export enum FeePaymentInterval {
  OneTime = 'one-time',
  Termly = 'termly',
  Sessional = 'sessional',
}

export enum InstitutionSettingType {
  Result = 'result',
  CurrentTerm = 'current-term',
  CurrentAcademicSession = 'current-academic-session',
  UsesMidTermResult = 'uses-mid-term-result',
  CurrentlyOnMidTerm = 'currently-on-mid-term',
  Stamp = 'stamp',
  PaymentKeys = 'payment-keys',
  ResultActivationRequired = 'result-activation-required',
  PinUsageCount = 'pin-usage-count',
  LockTermSession = 'lock-term-session',
  UserFullNameFormat = 'user-full-name-format',
  AttendanceNotification = 'attendance-notification',
  PreferredMessageOption = 'preferred-message-option',
}

export enum AttendanceNotificationType {
  None = 'none',
  CheckIn = 'check-in',
  CheckInAndOut = 'check-in-and-out',
  CheckOut = 'check-out',
}

export enum UserFullNameFormat {
  FirstOtherLast = 'first-other-last',
  FirstLastOther = 'first-last-other',
  LastFirstOther = 'last-first-other',
  LastOtherFirst = 'last-other-first',
  OtherFirstLast = 'other-first-last',
  OtherLastFirst = 'other-last-first',
}

export enum ResultSettingType {
  Template = 'template',
  TemplateFirstTerm = 'template-first-term',
  TemplateSecondTerm = 'template-second-term',
  TemplateThirdTerm = 'template-third-term',
  TemplateMidTerm = 'template-mid-term',
  TemplateSession = 'template-session',
  PositionDisplayType = 'position-display-type',
  ExamMode = 'exam-mode',
  UseSessionResultAsThirdTerm = 'use-session-result-as-third-term',
  DisplayResult = 'display-result',
  DisplayGrade = 'display-grade',
  DisplaySubjectPosition = 'display-subject-position',
  DisplayClassPosition = 'display-class-position',
  DisplayHeight = 'display-height',
  DisplayTotaling = 'display-totaling',
  DisplayStudentCount = 'display-student-count',
  DisplaySubjectGrade = 'display-subject-grade',
  DisplaySubjectComment = 'display-subject-comment',
  DisplayStudentName = 'display-student-name',
  DisplayStudentId = 'display-student-id',
  DisplayClass = 'display-class',
  DisplaySession = 'display-session',
  DisplayTerm = 'display-term',
  DisplaySchoolLogo = 'display-school-logo',
  AccentColor = 'accent-color',
}

export enum PositionDisplayType {
  Hidden = 'hidden',
  Position = 'position',
  Grade = 'grade',
}

export enum ResultExamMode {
  None = 'none',
  MidTerm = 'mid-term',
  FullTerm = 'full-term',
  Both = 'both',
}

export enum ResultSheetType {
  Session = 'session',
  MidTerm = 'mid-term',
  FullTerm = 'full-term',
}

export enum Religion {
  Christianity = 'christianity',
  Islam = 'islam',
  Others = 'others',
}

export enum EventStatus {
  Active = 'active',
  Ended = 'ended',
}

export enum EventType {
  StudentTest = 'student-test',
  AdmissionExam = 'admission-exam',
  RecruitmentTest = 'recruitment-test',
}

export enum ExamStatus {
  Active = 'active',
  Ended = 'ended',
  Pending = 'pending',
  Paused = 'paused',
}

export enum Nationality {
  Nigeria = 'nigeria',
  Others = 'others',
}

export enum ResultCommentTemplateType {
  All = '',
  MidTermResult = 'mid-term-result',
  FullTermResult = 'term-result',
  SessionResult = 'session-result',
}

export enum Grade {
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
  E = 'E',
  F = 'F',
}

export enum PriceType {
  ResultChecking = 'result-checking',
  EmailSending = 'email-sending',
  SmsSending = 'sms-sending',
}

export enum PaymentStructure {
  PerUnit = 'per-unit',
  PerTerm = 'per-term',
  PerSession = 'per-session',
  PerStudentPerTerm = 'per-student-per-term',
  PerStudentPerSession = 'per-student-per-session',
}

export enum NoteStatusType {
  Draft = 'draft',
  Published = 'published',
}

export enum TimetableActionableType {
  Course = 'course',
  SchoolActivity = 'school-activity',
}

export enum AdmissionStatusType {
  Pending = 'pending',
  Admitted = 'admitted',
  Declined = 'declined',
}

export enum RecruitmentApplicationStatus {
  Pending = 'pending',
  Shortlisted = 'shortlisted',
  Hired = 'hired',
  Declined = 'declined',
}

export enum WithdrawalStatusType {
  // Pending = 'pending',
  Paid = 'paid',
  Declined = 'declined',
}

export interface ExamAttempt {
  [questionId: string | number]: string | { attempt?: string };
}

export interface BreadCrumbParam {
  title: string;
  href?: string;
}

export interface PaymentKey {
  private_key: string;
  public_key: string;
}

export interface TimetableCell {
  id?: number;
  day: number;
  start_time: string;
  end_time: string;
  actionable_type?: string;
  actionable_id?: number;
  actionable_name?: string;
  classification_id: number;
  coordinators?: {
    coordinator_user_id?: number;
    coordinator_name?: string;
  }[];
}

export interface FeeItem {
  title: string;
  amount: number;
}

export enum FeeCategoryType {
  Institution = 'institution',
  Classification = 'classification',
  ClassificationGroup = 'classification-group',
  Student = 'student',
  Association = 'association',
}

export enum MessageRecipientType {
  Institution = 'institution',
  Classification = 'classification',
  ClassificationGroup = 'classification-group',
  Association = 'association',
}

export enum InstitutionUserStatus {
  Active = 'active',
  Suspended = 'suspended',
}

export enum InstitutionStatus {
  Active = 'active',
  Suspended = 'suspended',
}

export enum PaymentMerchantType {
  Monnify = 'monnify',
  PaymentPoint = 'payment-point',
  Paystack = 'paystack',
  Rave = 'rave',
  UserWallet = 'user-wallet',
  Manual = 'manual',
}

export const DefaultPaymentMerchantType = PaymentMerchantType.Paystack;

export enum PaymentStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  Cancelled = 'cancelled',
}

export enum PaymentPurpose {
  Fee = 'fee',
  WalletFunding = 'wallet-funding',
  AdmissionFormPurchase = 'admission-form-purchase',
}
