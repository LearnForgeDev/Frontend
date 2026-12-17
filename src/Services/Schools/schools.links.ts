export function schoolLinkQueryKey(userPublicId: string | undefined, id: string | null) {
  return ['school-link', userPublicId, id] as const;
}

export function createSchoolLinkQueryKey(userPublicId: string | undefined, schoolPublicId: string | undefined, target: string | null) {
  return ['create-school-link', userPublicId, schoolPublicId, target] as const;
}

export function schoolLinkTarget(path: string, search: URLSearchParams) {
  const [, app, section, id, action, child, mode, ...rest] = path.replace(/\/$/, '').split('/');
  if (app !== 'app' || rest.length) {
    return null;
  }
  if (section === 'calls' && !id && search.get('room')?.trim()) {
    return `call/${search.get('room')!.trim()}`;
  }
  if (section === 'schedule' && !id && search.get('eventId')) {
    return `event/${search.get('eventId')}`;
  }
  if (section === 'chats' && !id && search.get('user')) {
    return `direct/${search.get('user')}`;
  }
  if (!id) {
    return null;
  }
  if (section === 'lessons' && !action) {
    return `lesson/${id}`;
  }
  if (section === 'courses' && !action) {
    return `course/${id}`;
  }
  if (section === 'courses' && action === 'lessons' && child && !mode) {
    const item = search.get('item');
    return `course-lesson/${id}/${child}${item ? `/${item}` : ''}`;
  }
  if (section === 'homework' && !['new', 'review-queue'].includes(id.toLowerCase())) {
    if (!action || (action === 'edit' && !child)) {
      return `${action ? 'homework-edit' : 'homework'}/${id}`;
    }
    if (action === 'attempts' && child && (!mode || mode === 'review')) {
      return `${mode ? 'review' : 'attempt'}/${id}/${child}`;
    }
  }
  return null;
}

export function withSchoolLink(pathname: string, search: string, hash: string, token: string) {
  const params = new URLSearchParams(search);
  params.set('share', token);
  return `${pathname}?${params}${hash}`;
}

export function callInviteUrl(token: string, room: string, title?: string | null) {
  const search = new URLSearchParams({ room });
  if (title) {
    search.set('title', title);
  }
  return window.location.origin + withSchoolLink('/app/calls', search.toString(), '', token);
}
