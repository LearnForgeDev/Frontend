import { configureStore } from '@reduxjs/toolkit';
import homework from '@/Storage/Homework/homework.slice';
import courses from '@/Storage/Courses/courses.slice';
import { subscriptions } from '@/Storage/Subscriptions/subscriptions.slice';

export function createApplicationStore() {
  return configureStore({
    reducer: { homework, courses, subscriptions: subscriptions.reducer },
    middleware: defaults => defaults().concat(subscriptions.middleware),
  });
}
