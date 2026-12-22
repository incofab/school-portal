<?php

namespace App\Enums;

enum ResultSettingType: string
{
  case Template = 'template';
  case TemplateFirstTerm = 'template-first-term';
  case TemplateSecondTerm = 'template-second-term';
  case TemplateThirdTerm = 'template-third-term';
  case TemplateMidTerm = 'template-mid-term';
  case TemplateSession = 'template-session';
  case PositionDisplayType = 'position-display-type';
  case ExamMode = 'exam-mode';
  case UseSessionResultAsThirdTerm = 'use-session-result-as-third-term';
  case DisplayResult = 'display-result';
  case DisplayGrade = 'display-grade';
  case DisplaySubjectPosition = 'display-subject-position';
  case DisplayClassPosition = 'display-class-position';
  case DisplayHeight = 'display-height';
  case DisplayTotaling = 'display-totaling';
  case DisplayStudentCount = 'display-student-count';
  case DisplaySubjectGrade = 'display-subject-grade';
  case DisplaySubjectComment = 'display-subject-comment';
  case DisplayStudentName = 'display-student-name';
  case DisplayStudentId = 'display-student-id';
  case DisplayClass = 'display-class';
  case DisplaySession = 'display-session';
  case DisplayTerm = 'display-term';
  case DisplaySchoolLogo = 'display-school-logo';
  case AccentColor = 'accent-color';
}
