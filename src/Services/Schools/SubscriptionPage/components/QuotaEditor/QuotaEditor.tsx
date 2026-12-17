import AddRoundedIcon from '@mui/icons-material/AddRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import { Box, IconButton, Tooltip } from '@mui/material';
import { useId, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';

import { formatPrice } from '../../SubscriptionPage.utils';
import type { QuotaEditorProps, QuotaField, QuotaRowProps } from './QuotaEditor.type';
import {
  editorSx,
  floorSx,
  headerSx,
  infoSx,
  metricSx,
  rowSx,
  rowsSx,
  scaleSx,
  sliderSx,
  stepperSx,
  subtotalSx,
  trackSx,
} from './QuotaEditor.styles';

const BYTES_PER_GIGABYTE = 1_000_000_000;
const TRACK_STEPS = 10_000;
const NUMBER_FORMAT = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const QUOTA_FIELDS: QuotaField[] = ['students', 'moderators', 'storageGb'];
const QUOTAS = {
  students: { label: 'Ученики', rate: 'за ученика', marks: [10, 50, 200] },
  moderators: { label: 'Преподаватели', rate: 'за место', marks: [1, 3, 10] },
  storageGb: { label: 'Диск', rate: 'за ГБ', marks: [5, 20, 100] },
};
const KEY_STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowUp: 1,
  PageDown: -10,
  PageUp: 10,
};

function formatGigabytes(gigabytes: number) {
  return `${NUMBER_FORMAT.format(gigabytes)} ГБ`;
}

function formatDiskDetails(bytes: number) {
  if (bytes > 0 && bytes < BYTES_PER_GIGABYTE / 100) {
    return `${NUMBER_FORMAT.format(bytes / 1_000_000)} МБ`;
  }
  return formatGigabytes(bytes / BYTES_PER_GIGABYTE);
}

function getTrackPosition(marks: number[], value: number) {
  const end = marks.findIndex(mark => mark >= value);
  if (end <= 0) {
    return 0;
  }
  const startValue = marks[end - 1];
  const fraction = (value - startValue) / (marks[end] - startValue);
  return Math.round((end - 1 + fraction) / (marks.length - 1) * TRACK_STEPS);
}

function getTrackValue(marks: number[], position: number) {
  if (marks.length === 1) {
    return marks[0];
  }
  const distance = position / TRACK_STEPS * (marks.length - 1);
  const start = Math.min(Math.floor(distance), marks.length - 2);
  return marks[start] + (distance - start) * (marks[start + 1] - marks[start]);
}

function QuotaRow({ field, plan, limits, usage, minimum, selection, onChange, disabled }: QuotaRowProps) {
  const floorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const quota = QUOTAS[field];
  const { step, pricePerStep, minimum: catalogMin, maximum: catalogMax } = plan[field];
  const floor = minimum[field];
  const max = catalogMin + Math.floor((catalogMax - catalogMin) / step) * step;
  const value = selection[field];
  const locked = disabled || floor === max;
  const diskBytes = usage.storageBytes + usage.reservedBytes;
  const used = field === 'storageGb' ? diskBytes / BYTES_PER_GIGABYTE : usage[field];
  const ticks = quota.marks.map(mark => catalogMin + Math.round((mark - catalogMin) / step) * step);
  const marks = [...new Set([floor, ...ticks.filter(tick => tick > floor && tick < max), max])];
  const position = getTrackPosition(marks, value);
  const price = (value - catalogMin) / step * pricePerStep;
  const rangeLabel = field === 'storageGb' ? 'Диск, ГБ' : quota.label;
  const usedLabel = NUMBER_FORMAT.format(used);
  const currentLabel = field === 'storageGb'
    ? formatGigabytes(limits[field])
    : NUMBER_FORMAT.format(limits[field]);
  const ownerOnly = field === 'moderators' && used === 0 && limits.moderators === 0;
  const draftBelowFloor = draft !== null && draft !== '' && Number(draft) < floor;
  const showFloor = floor > catalogMin && (value === floor || draftBelowFloor);

  function select(next: number) {
    const snapped = floor + Math.round((next - floor) / step) * step;
    const valid = Math.min(max, Math.max(floor, snapped));
    if (valid !== value) {
      onChange({ ...selection, [field]: valid });
    }
  }

  function handleSliderKey(event: KeyboardEvent<HTMLInputElement>) {
    const increment = KEY_STEPS[event.key];
    if (increment !== undefined || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = increment === undefined
        ? (event.key === 'Home' ? floor : max)
        : value + increment * step;
      select(next);
    }
  }

  function handleNumberChange(event: ChangeEvent<HTMLInputElement>) {
    const { value: text, valueAsNumber } = event.currentTarget;
    setDraft(text);
    if (valueAsNumber >= floor && valueAsNumber <= max && (valueAsNumber - floor) % step === 0) {
      select(valueAsNumber);
    }
  }

  function commitNumber() {
    if (draft && Number.isFinite(Number(draft))) {
      select(Number(draft));
    }
    setDraft(null);
  }

  return (
    <Box sx={rowSx}>
      <Box sx={metricSx}>
        <strong>
          {quota.label}
          {field === 'storageGb' && (
            <Tooltip describeChild title={`Файлы: ${formatDiskDetails(usage.storageBytes)}. В резерве: ${formatDiskDetails(usage.reservedBytes)}. Свободно: ${formatDiskDetails(Math.max(0, limits.storageBytes - diskBytes))}.`}>
              <IconButton aria-label="Как учитывается место на диске" size="small" sx={infoSx}>
                <InfoOutlinedIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          )}
        </strong>
        <Box component="small" sx={{ color: used > limits[field] ? 'var(--subscription-warning, #8b5510)' : 'var(--subscription-muted, #5b6470)' }}>
          {ownerOnly ? 'Только владелец' : `${usedLabel} из ${currentLabel}`}
        </Box>
      </Box>
      <Box sx={sliderSx}>
        <Box aria-hidden="true" sx={trackSx}>
          <span style={{ width: `${position / TRACK_STEPS * 100}%` }} />
          {marks.slice(1, -1).map(mark => {
            const tick = getTrackPosition(marks, mark);
            return <i key={mark} style={{ left: `${tick / TRACK_STEPS * 100}%`, backgroundColor: tick <= position ? '#dce7ff' : undefined }} />;
          })}
        </Box>
        <input
          type="range"
          min={0}
          max={TRACK_STEPS}
          value={position}
          aria-label={`${rangeLabel}, изменить лимит`}
          aria-valuetext={field === 'storageGb' ? formatGigabytes(value) : NUMBER_FORMAT.format(value)}
          aria-describedby={showFloor ? floorId : undefined}
          disabled={locked}
          onChange={event => select(getTrackValue(marks, event.currentTarget.valueAsNumber))}
          onKeyDown={handleSliderKey}
        />
        <Box aria-hidden="true" sx={scaleSx}>
          {marks.map(mark => (
            <span key={mark} style={{ left: `${getTrackPosition(marks, mark) / TRACK_STEPS * 100}%` }}>
              {NUMBER_FORMAT.format(mark)}
            </span>
          ))}
        </Box>
      </Box>
      <Box sx={stepperSx}>
        <IconButton aria-label={`Уменьшить лимит: ${rangeLabel.toLocaleLowerCase('ru-RU')}`} disabled={disabled || value <= floor} onClick={() => select(value - step)}>
          <RemoveRoundedIcon />
        </IconButton>
        <input
          type="number"
          inputMode="numeric"
          min={floor}
          max={max}
          step={step}
          value={draft ?? value}
          aria-label={`${rangeLabel}, новый лимит`}
          aria-describedby={showFloor ? floorId : undefined}
          aria-invalid={draftBelowFloor || undefined}
          disabled={locked}
          onChange={handleNumberChange}
          onBlur={commitNumber}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitNumber();
            }
          }}
        />
        <IconButton aria-label={`Увеличить лимит: ${rangeLabel.toLocaleLowerCase('ru-RU')}`} disabled={disabled || value >= max} onClick={() => select(value + step)}>
          <AddRoundedIcon />
        </IconButton>
      </Box>
      <Box sx={subtotalSx}>
        <strong>{formatPrice(price, plan.currency)}</strong>
        <small>{formatPrice(pricePerStep, plan.currency)} {step === 1 ? quota.rate : `за шаг ${step}`}</small>
      </Box>
      {showFloor && (
        <Box component="p" id={floorId} sx={floorSx} role="status">
          {field === 'storageGb'
            ? `Ниже ${formatGigabytes(floor)} нельзя. Занято ${formatGigabytes(used)} с учётом загрузок.`
            : `Минимум ${NUMBER_FORMAT.format(floor)}. Занято мест: ${usedLabel}.`}
        </Box>
      )}
    </Box>
  );
}

export default function QuotaEditor(props: QuotaEditorProps) {
  return (
    <Box sx={editorSx}>
      <Box sx={headerSx} aria-hidden="true">
        <span>Использовано</span>
        <span>Настройка лимита</span>
        <span>Новый лимит</span>
        <span>{props.plan.periodMonths === 1 ? 'За месяц' : `За ${props.plan.periodMonths} мес.`}</span>
      </Box>
      <Box sx={rowsSx}>
        {QUOTA_FIELDS.map(field => <QuotaRow key={field} {...props} field={field} />)}
      </Box>
    </Box>
  );
}
