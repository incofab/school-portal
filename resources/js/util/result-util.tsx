import useSharedProps from '@/hooks/use-shared-props';
import {
  AcademicSession,
  Assessment,
  ClassResultInfo,
  Classification,
  ClassificationGroup,
  CourseResult,
  CourseResultInfo,
  LearningEvaluation,
  ResultCommentTemplate,
  SessionResult,
  Student,
  TermDetail,
  TermResult,
} from '@/types/models';
import {
  PositionDisplayType,
  ResultCommentTemplateType,
  ResultSettingType,
} from '@/types/types';
import { Text } from '@chakra-ui/react';

const ResultUtil = {
  getClassificationGroupTitles: function (
    classification?: Classification | ClassificationGroup | null
  ) {
    const group =
      classification && 'classification_group' in classification
        ? classification.classification_group
        : classification;
    const headOfSchool = group?.head_of_school_title || 'Principal';
    const headOfClass = group?.head_of_class_title || 'Form Teacher';
    const students = group?.student_title || 'Students';
    const student = this.singularizeTitle(students);

    return {
      headOfSchool,
      headOfClass,
      student,
      students,
      headOfSchoolPossessive: this.possessiveTitle(headOfSchool),
      headOfClassPossessive: this.possessiveTitle(headOfClass),
      studentPossessive: this.possessiveTitle(student),
      studentsPossessive: this.possessiveTitle(students),
    };
  },

  singularizeTitle: function (title: string) {
    const trimmed = title.trim();
    const lower = trimmed.toLowerCase();

    if (lower.endsWith('ies')) {
      return trimmed.slice(0, -3) + 'y';
    }

    if (lower.endsWith('s') && !lower.endsWith('ss')) {
      return trimmed.slice(0, -1);
    }

    return trimmed;
  },

  possessiveTitle: function (title: string) {
    return title.endsWith('s') ? `${title}'` : `${title}'s`;
  },

  getPositionSuffix: function (position: number) {
    const lastChar = position % 10;
    let suffix = '';
    switch (lastChar) {
      case 1:
        suffix = 'st';
        break;
      case 2:
        suffix = 'nd';
        break;
      case 3:
        suffix = 'rd';
        break;
      default:
        suffix = 'th';
        break;
    }
    if (position >= 11 && position <= 20) {
      suffix = 'th';
    }
    return suffix;
  },

  formatPosition: function (position: number) {
    return (
      <>
        {position}
        <sup>{this.getPositionSuffix(position)}</sup>
      </>
    );
  },

  getRemark: function (grade: string) {
    switch (grade) {
      case 'A':
        return 'Excellent';
      case 'B':
        return 'Very Good';
      case 'C':
        return 'Good';
      case 'D':
        return 'Fair';
      case 'E':
        return 'Poor';
      case 'F':
        return 'Failed';
      default:
        return 'Unknown';
    }
  },

  getGrade: function (
    score: number,
    resultCommentTemplate?: ResultCommentTemplate[]
  ) {
    let grade = '';
    let pointsGrade = 0;
    let remark = '';
    let range = '';

    if (score < 40) {
      grade = 'F';
      remark = 'Progressing';
      range = '1.0% - 39.0%';
      pointsGrade = 0;
    } else if (score < 50) {
      grade = 'E';
      remark = 'Fair';
      range = '40.0% - 49.0%';
      pointsGrade = 2;
    } else if (score < 60) {
      grade = 'D';
      remark = 'Pass';
      range = '50.0% - 59.0%';
      pointsGrade = 3;
    } else if (score < 70) {
      grade = 'C';
      remark = 'Good';
      range = '60.0% - 69.0%';
      pointsGrade = 4;
    } else if (score < 90) {
      grade = 'B';
      remark = 'Very Good';
      range = '70.0% - 89.0%';
      pointsGrade = 4;
    } else {
      grade = 'A';
      remark = 'Excellent';
      range = '90.0% - Above';
      pointsGrade = 5;
    }

    const comment = ResultUtil.getCommentFromTemplate(
      score,
      resultCommentTemplate
    );

    if (comment) {
      grade = comment.grade;
      remark = comment.grade_label;
      range = `${comment.min} - ${comment.max}`;
    }
    return { grade, remark, range, pointsGrade };
  },

  getGradeColor: function (grade: string) {
    switch (grade) {
      case 'A':
      case 'A1':
        return 'green';
      case 'B':
      case 'B2':
      case 'B3':
        return 'teal';
      case 'C':
      case 'C4':
      case 'C5':
      case 'C6':
        return 'blue';
      case 'D':
      case 'D7':
        return 'yellow';
      case 'E':
      case 'E8':
        return 'orange';
      case 'F':
      case 'F9':
        return 'red';
      default:
        return 'gray';
    }
  },

  getClassSection: function (classTitle: string) {
    classTitle = classTitle.toLowerCase().replaceAll(' ', '');
    if (classTitle.indexOf('ss') >= 0 || classTitle.indexOf('ss') >= 0) {
      return 'Senior Secondary Section';
    } else if (
      classTitle.indexOf('js') >= 0 ||
      classTitle.indexOf('j.s') >= 0
    ) {
      return 'Junior Secondary Section';
    } else if (classTitle.indexOf('primary')) {
      return 'Primary Section';
    } else {
      return 'School Section';
    }
  },

  VerticalText: function ({ text }: { text: string }) {
    return <Text className="vertical-header">{text}</Text>;
  },

  getAssessmentScore: function (courseResult: CourseResult) {
    let total = 0;
    Object.entries(courseResult.assessment_values).map(
      ([key, val]) => (total += Number(val))
    );
    return total;
  },

  getAssessmentValue: function (
    courseResult: CourseResult,
    assessment: Assessment,
    fallback: number | string = 0
  ) {
    const values = courseResult.assessment_values ?? {};
    if (assessment.result_key && values[assessment.result_key] !== undefined) {
      return values[assessment.result_key];
    }

    if (values[assessment.raw_title] !== undefined) {
      return values[assessment.raw_title];
    }

    const keyedValue = Object.entries(values).find(([key]) => {
      const separatorIndex = key.lastIndexOf('|');
      return (
        separatorIndex >= 0 &&
        Number(key.slice(separatorIndex + 1)) === assessment.id
      );
    });

    return keyedValue?.[1] ?? fallback;
  },

  assessmentExistsInCourseResult: function (
    courseResult: CourseResult,
    assessment: Assessment
  ) {
    const values = courseResult.assessment_values ?? {};
    return Object.keys(values).some((key) => {
      const arr = key.split('|');
      return (
        Number(arr[1] ?? 0) == assessment.id || arr[0] == assessment.raw_title
      );
    });
  },

  exportAsPdf: async function (
    id: string,
    filename: string | undefined = undefined
  ) {
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF('portrait', 'pt', 'a4');

    const allowance = 40;
    const htmlWidth = 900 + allowance;
    const a4Width = 595;

    doc.setFont('helvetica');
    // @ts-ignore
    doc.html(document.querySelector(`#${id}`) ?? '', {
      x: 10,
      y: 10,
      html2canvas: {
        scale: a4Width / htmlWidth, // default is window.devicePixelRatio
      },
      callback: function () {
        doc.save(`${filename ?? 'result-sheet'}.pdf`);
        // window.open(doc.output('bloburl')); // to debug
      },
    });
  },

  //https://stackoverflow.com/questions/18191893/generate-pdf-from-html-in-div-using-javascript#:~:text=No%20depenencies%2C%20pure%20JS
  /*
  function printDiv({divId, title}) {
    let mywindow = window.open('', 'PRINT', 'height=650,width=900,top=100,left=150');
  
    mywindow.document.write(`<html><head><title>${title}</title>`);
    mywindow.document.write('</head><body >');
    mywindow.document.write(document.getElementById(divId).innerHTML);
    mywindow.document.write('</body></html>');
  
    mywindow.document.close(); // necessary for IE >= 10
    mywindow.focus(); // necessary for IE >= 10
  
    mywindow.print();
    mywindow.close();
  
    return true;
  }
  */

  getCommentFromTemplate: function (
    score: number,
    commentTemplate?: ResultCommentTemplate[]
  ) {
    if (!commentTemplate) {
      return undefined;
    }
    score = Math.round(score);
    const comment = commentTemplate.find(
      (item) => Number(item.min) <= score && Number(item.max) >= score
    );
    return comment;
  },

  getPrincipalsComment: (
    score?: number,
    commentTemplate?: ResultCommentTemplate[],
    defaultComment?: string
  ) => {
    if (!score) return defaultComment;
    return (
      defaultComment ??
      ResultUtil.getCommentFromTemplate(score, commentTemplate)?.comment
    );
  },

  getTeachersComment: (
    score?: number,
    commentTemplate?: ResultCommentTemplate[],
    defaultComment?: string
  ) => {
    if (!score) return defaultComment;
    return (
      defaultComment ??
      ResultUtil.getCommentFromTemplate(score, commentTemplate)?.comment_2
    );
  },

  getRelevantAssessments: function (
    assessments: Assessment[] | undefined,
    courseResults: CourseResult[]
  ) {
    assessments = assessments ?? [];
    const relevantAssessments: Assessment[] = [];
    assessments.forEach((assessment) => {
      if (relevantAssessments.some((ass) => ass.id == assessment.id)) {
        return;
      }

      if (
        courseResults.some((courseResult) =>
          ResultUtil.assessmentExistsInCourseResult(courseResult, assessment)
        )
      ) {
        relevantAssessments.push(assessment);
      }
    });
    return relevantAssessments;
  },

  /** This should be removed next term. Grades should not be shown in the list-course-results */
  filterTemplates: function (
    allResultComments: ResultCommentTemplate[],
    classificationId: number,
    forMidTerm: boolean
  ) {
    const filteredResultComments = [];
    for (let i = 0; i < allResultComments.length; i++) {
      const comment = allResultComments[i];
      if (comment.type) {
        if (
          forMidTerm &&
          comment.type === ResultCommentTemplateType.MidTermResult
        ) {
          filteredResultComments.push(comment);
        } else if (
          !forMidTerm &&
          comment.type === ResultCommentTemplateType.FullTermResult
        ) {
          filteredResultComments.push(comment);
        } else {
          continue;
        }
      }
      if ((comment.classifications?.length ?? 0) === 0) {
        filteredResultComments.push(comment);
        continue;
      }
      for (let j = 0; j < comment.classifications!.length; j++) {
        const classification = comment.classifications![j];
        if (classification.id === classificationId) {
          filteredResultComments.push(comment);
          break;
        }
      }
    }
    return filteredResultComments;
  },
};

export default ResultUtil;

export function useResultSetting() {
  const { resultSetting } = useSharedProps();
  const enabled = (key: ResultSettingType, fallback = true) =>
    resultSetting[key] === undefined ? fallback : Boolean(resultSetting[key]);
  const hidePosition =
    resultSetting[ResultSettingType.PositionDisplayType] ===
    PositionDisplayType.Hidden;
  const showGrade =
    resultSetting[ResultSettingType.PositionDisplayType] ===
    PositionDisplayType.Grade;
  const displaySubjectPosition = enabled(
    ResultSettingType.DisplaySubjectPosition,
    !hidePosition
  );
  const displayClassPosition = enabled(
    ResultSettingType.DisplayClassPosition,
    !hidePosition
  );
  const displayGrade = enabled(ResultSettingType.DisplayGrade, showGrade);
  const shouldDisplayHeaderDetail = (label: string) => {
    const normalized = label.toLowerCase();
    if (
      normalized.includes('average') ||
      normalized.includes('total') ||
      normalized.includes('maximum')
    )
      return enabled(ResultSettingType.DisplayTotaling);
    if (normalized.includes('name'))
      return enabled(ResultSettingType.DisplayStudentName);
    if (normalized.includes('id') || normalized.includes('portal'))
      return enabled(ResultSettingType.DisplayStudentId);
    if (normalized.includes('height') || normalized.includes('weight'))
      return enabled(ResultSettingType.DisplayHeight);
    if (normalized.includes('student') && normalized.includes('class'))
      return enabled(ResultSettingType.DisplayStudentCount);
    if (normalized.includes('position')) return displayClassPosition;
    if (normalized === 'grade' || normalized.includes('overall grade'))
      return displayGrade;
    if (normalized.includes('class'))
      return enabled(ResultSettingType.DisplayClass);
    if (normalized.includes('session'))
      return enabled(ResultSettingType.DisplaySession);
    if (normalized.includes('term'))
      return enabled(ResultSettingType.DisplayTerm);
    return true;
  };

  return {
    hidePosition: !displaySubjectPosition,
    showGrade: displayGrade,
    displayGrade,
    showPosition: displaySubjectPosition,
    displayResult: enabled(ResultSettingType.DisplayResult),
    displaySubjectPosition,
    displayClassPosition,
    displayHeight: enabled(ResultSettingType.DisplayHeight),
    displayTotaling: enabled(ResultSettingType.DisplayTotaling),
    displayStudentCount: enabled(ResultSettingType.DisplayStudentCount),
    displaySubjectGrade: enabled(ResultSettingType.DisplaySubjectGrade),
    displaySubjectComment: enabled(ResultSettingType.DisplaySubjectComment),
    displayStudentName: enabled(ResultSettingType.DisplayStudentName),
    displayStudentId: enabled(ResultSettingType.DisplayStudentId),
    displayClass: enabled(ResultSettingType.DisplayClass),
    displaySession: enabled(ResultSettingType.DisplaySession),
    displayTerm: enabled(ResultSettingType.DisplayTerm),
    displaySchoolLogo: enabled(ResultSettingType.DisplaySchoolLogo),
    shouldDisplayHeaderDetail,
    accentColor:
      typeof resultSetting[ResultSettingType.AccentColor] === 'string'
        ? String(resultSetting[ResultSettingType.AccentColor])
        : '#1f4e79',
  };
}

export interface ResultProps {
  termResult: TermResult;
  courseResults: CourseResult[];
  classResultInfo: ClassResultInfo;
  courseResultInfoData: { [course_id: string | number]: CourseResultInfo };
  subjectCumulativeAverages: { [course_id: string | number]: number };
  subjectTermTotals?: {
    [course_id: string | number]: {
      first?: number;
      second?: number;
      third?: number;
    };
  };
  termTotalsByTerm?: {
    [term: string]: {
      total_score?: number;
      average?: number;
    };
  };
  academicSession: AcademicSession;
  classification: Classification;
  student: Student;
  assessments: Assessment[];
  learningEvaluations: LearningEvaluation[];
  resultCommentTemplate: ResultCommentTemplate[];
  termDetail?: TermDetail;
  showExamResult: boolean;
  signed_url: string;
  sessionResult?: SessionResult;
}
