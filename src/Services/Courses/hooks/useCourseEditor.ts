import { isAxiosError } from 'axios';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { CourseBlock, CourseDetail } from '../Courses.type';
import { useToast } from '@/Storage/useToastStore';
import { getStudentOptions } from '../utils/courseOptions';
import { areCourseItemInputsEqual } from '../utils/courseProgram.conversion';
import { validateCourse } from '../validation/courseValidation';
import { courseFormReducer, createCourseForm, getCourseInput } from './courseFormReducer';
import { COURSE_SAVE_ERROR } from './useCourseEditor.const';
import { CourseCreationUncertainError } from './saveCourse.errors';
import { useCourses } from './useCourses';

export function useCourseEditor(schoolPublicId: string, onSaved: (course: CourseDetail) => void, course?: CourseDetail) {
  const [form, dispatch] = useReducer(courseFormReducer, course, createCourseForm);
  const draftPublicId = useRef(course?.publicId);
  const [needsCompletionChoice, setNeedsCompletionChoice] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const isSaveBlocked = blockedMessage !== null;
  const feature = useCourses(schoolPublicId);
  const { read } = feature;
  const toast = useToast();
  const loadOptions = useCallback(() => {
    void read({ kind: 'options', refresh: true });
  }, [read]);
  useEffect(loadOptions, [loadOptions]);
  const optionsRequest = feature.state.requests.options;
  const sortEvents = (sortEventsDescending: boolean) => {
    void read({ kind: 'options', refresh: true, sortEventsDescending });
  };
  const isRefreshingOptions = optionsRequest?.status === 'pending';
  const refreshQueued = useRef(false);
  const refreshOptions = useCallback(() => {
    refreshQueued.current = isRefreshingOptions;
    if (!isRefreshingOptions) {
      loadOptions();
    }
  }, [isRefreshingOptions, loadOptions]);
  useEffect(() => {
    if (refreshQueued.current && !isRefreshingOptions) {
      refreshOptions();
    }
  }, [isRefreshingOptions, refreshOptions]);
  const studentOptions = getStudentOptions(feature.state.options?.students ?? [], course);
  const isSaving = feature.state.operations.save ?? false;
  const isLoading = !feature.state.options && optionsRequest?.status !== 'error';
  const hasOptionsError = optionsRequest?.status === 'error';
  const isError = hasOptionsError && !feature.state.options;
  const submit = async (keepCompletion?: boolean) => {
    const input = getCourseInput(form);
    const error = validateCourse(input);
    dispatch({ type: 'error', error });
    if (error || isLoading || isError || isSaving || isSaveBlocked) {
      return;
    }
    const programChanged = course && form.blocks.some(block => {
      if (block.kind !== 'supported' || !block.publicId) {
        return false;
      }
      const original = course.items.find(item => item.publicId === block.publicId)?.block;
      return original?.kind === 'supported' && !areCourseItemInputsEqual(original.input, block.input);
    });
    if (programChanged && keepCompletion === undefined) {
      setNeedsCompletionChoice(true);
      return;
    }
    setNeedsCompletionChoice(false);
    try {
      const saved = await feature.save({ ...input, keepCompletion: keepCompletion ?? true }, draftPublicId.current, publicId => {
        draftPublicId.current = publicId;
      }, (clientId, publicId) => dispatch({ type: 'created', clientId, publicId }));
      toast.success(course ? 'Курс сохранён' : 'Курс создан');
      onSaved(saved);
    } catch (failure) {
      if (failure instanceof CourseCreationUncertainError) {
        setBlockedMessage(failure.message);
      }
      const message = failure instanceof Error && !isAxiosError(failure) ? failure.message : COURSE_SAVE_ERROR;
      dispatch({ type: 'error', error: message });
      toast.error(message);
    }
  };
  return {
    form, resources: feature.resources, studentOptions,
    errorMessage: blockedMessage ?? form.error, groupOptions: feature.state.options?.groups ?? [],
    isLoading, isError, hasOptionsError, isSaving, isSaveBlocked, isRefreshingOptions,
    eventsDescending: feature.state.options?.eventsDescending,
    sortEvents: hasOptionsError && optionsRequest.sortEventsDescending === undefined ? undefined : sortEvents,
    homeworkError: feature.homework.status === 'error',
    submit, needsCompletionChoice, cancelCompletionChoice: () => setNeedsCompletionChoice(false), refreshOptions, retry: () => {
      if (optionsRequest?.status === 'error' && optionsRequest.sortEventsDescending !== undefined) {
        sortEvents(optionsRequest.sortEventsDescending);
      } else {
        refreshOptions();
      }
      void feature.homework.refresh();
    },
    setField: (field: 'title' | 'description', value: string) => dispatch({ type: 'field', field, value }),
    setBlocks: (blocks: CourseBlock[]) => dispatch({ type: 'blocks', blocks }),
    setStudents: (studentPublicIds: string[]) => dispatch({ type: 'students', studentPublicIds }),
    setGroups: (groupIds: number[]) => dispatch({ type: 'groups', groupIds }),
    setAccessMode: (accessMode: 'selected' | 'school') => dispatch({ type: 'access', accessMode }),
  };
}
