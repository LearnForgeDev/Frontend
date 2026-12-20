import { useId } from 'react';
import { Link } from 'react-router-dom';
import ArrowOutwardRoundedIcon from '@mui/icons-material/ArrowOutwardRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import { HOMEWORK_REVIEW_QUEUE_PATH, PUBLICATION_LABELS } from '../../homework.const';
import { formatHomeworkDate } from '../../homework.date';
import { deadlineText, quantity } from '../../homework.catalogue';
import { HomeworkArt } from '../HomeworkArt/HomeworkArt';
import type { HomeworkItemProps } from './HomeworkItem.type';
import css from './HomeworkItem.module.css';

export function HomeworkItem({ homework, layout, audience, reviews, today, canTeach }: HomeworkItemProps) {
  const id = useId();
  const { publicId, title, questions, publicationState, deadlineUtc, description } = homework;
  const points = questions.reduce((total, question) => total + question.points, 0);
  const card = layout === 'cards';
  const event = layout === 'calendar';
  const deadline = deadlineText(deadlineUtc, today, event);
  const waiting = canTeach && !event && reviews > 0;
  const work = quantity(reviews, 'работа', 'работы', 'работ');
  const state = canTeach && homework.canManage && <span className={css.badge} data-state={publicationState} title={PUBLICATION_LABELS[publicationState]}>
    {publicationState === 'Queued' ? 'В очереди' : PUBLICATION_LABELS[publicationState]}
  </span>;
  const due = deadline && deadlineUtc
    ? <time className={css.due} dateTime={deadlineUtc} data-today={deadline.dueToday} title={formatHomeworkDate(deadlineUtc) ?? undefined}>
      {!event && (deadline.dueToday ? <ScheduleRoundedIcon /> : card && <CalendarTodayOutlinedIcon />)}
      {deadline.text}
    </time>
    : !event && <span className={css.due}>{deadlineUtc ? 'Срок недоступен' : 'Без срока'}</span>;

  return <li className={css[layout]}>
    <Link to={encodeURIComponent(publicId)} className={css.link} aria-labelledby={id} title={description || undefined}>
      {event && due}
      <HomeworkArt title={title} cover={card} />
      <div className={css.body}>
        <span className={css.title} id={id}>{title}</span>
        {!canTeach && description && layout === 'list' && <span className={css.description}>{description}</span>}
        <span className={css.meta}>
          {audience && <span className={css.inlineGroup}>{audience} · </span>}
          {quantity(questions.length, 'вопрос', 'вопроса', 'вопросов')} · {quantity(points, 'балл', 'балла', 'баллов')}
        </span>
        {!canTeach && description && card && <span className={css.description}>{description}</span>}
      </div>
      {layout === 'list' && canTeach && <span className={css.group} title={audience}>{audience || '—'}</span>}
      {!event && due}
      {state}
      {layout === 'list' && canTeach && <span className={css.blank}>{!waiting && '—'}</span>}
      {(!card || !waiting) && <ChevronRightRoundedIcon className={css.chevron} />}
    </Link>
    {waiting && <Link className={css.reviews} to={`${HOMEWORK_REVIEW_QUEUE_PATH}?homework=${encodeURIComponent(publicId)}`}
      aria-label={`Проверить работы по заданию «${title}» (${reviews})`}>
      {work}<ArrowOutwardRoundedIcon />
    </Link>}
  </li>;
}
