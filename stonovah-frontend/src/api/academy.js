// Stonovah Academy API. Base public: /api/academy, learner: /api/academy/learner,
// admin: /api/admin/academy. Meeting Platform: /api/meetings.
import { api } from './apiClient';
import { clean, toForm, multipart } from './pubHttp';

const P = '/api/academy';
const L = '/api/academy/learner';
const A = '/api/admin/academy';
const M = '/api/meetings';
const MA = '/api/admin/meetings';
const MP = '/api/meetings/public';
const enc = encodeURIComponent;
const d = (p) => p.then((r) => r.data?.data ?? null);
const whole = (p) => p.then((r) => r.data);

export const academyApi = {
  public: {
    courses: (params) => whole(api.get(`${P}/courses`, { params: clean(params) })),
    course: (slug) => d(api.get(`${P}/courses/${enc(slug)}`)),
    preview: (lessonId) => d(api.get(`${P}/lessons/${enc(lessonId)}/preview`)),
    liveClasses: () => d(api.get(`${P}/live-classes`)),
    info: () => d(api.get(`${P}/info`)),
  },

  learner: {
    enroll: (slug) => d(api.post(`${L}/courses/${enc(slug)}/enroll`)),
    verifyPayment: (reference) => d(api.post(`${L}/orders/${enc(reference)}/verify`)),
    myCourses: () => d(api.get(`${L}/my/courses`)),
    course: (id) => d(api.get(`${L}/my/courses/${enc(id)}`)),
    fullVideo: (id) => d(api.get(`${L}/my/courses/${enc(id)}/full-video`)),
    certificatePdf: (id) => api.get(`${L}/my/certificates/${enc(id)}/download`, { responseType: 'blob' }),
    certificates: () => d(api.get(`${L}/my/certificates`)),
    liveClasses: () => d(api.get(`${L}/my/live-classes`)),
    progress: (lessonId, body) => d(api.post(`${L}/lessons/${enc(lessonId)}/progress`, body)),
    video: (lessonId) => d(api.get(`${L}/lessons/${enc(lessonId)}/video`)),
    resource: (resourceId) => d(api.get(`${L}/resources/${enc(resourceId)}`)),
    book: (liveClassId) => d(api.post(`${L}/live-classes/${enc(liveClassId)}/book`)),
    cancelBooking: (liveClassId) => d(api.post(`${L}/live-classes/${enc(liveClassId)}/cancel`)),
    join: (liveClassId) => d(api.post(`${L}/live-classes/${enc(liveClassId)}/join`)),
  },

  admin: {
    overview: () => d(api.get(`${A}/overview`)),

    courses: {
      list: (params) => whole(api.get(`${A}/courses`, { params: clean(params) })),
      get: (id) => d(api.get(`${A}/courses/${enc(id)}`)),
      create: (body) => d(api.post(`${A}/courses`, body)),
      update: (id, body) => d(api.patch(`${A}/courses/${enc(id)}`, body)),
      remove: (id) => d(api.delete(`${A}/courses/${enc(id)}`)),
      publish: (id) => d(api.post(`${A}/courses/${enc(id)}/publish`)),
      unpublish: (id) => d(api.post(`${A}/courses/${enc(id)}/unpublish`)),
      archive: (id) => d(api.post(`${A}/courses/${enc(id)}/archive`)),
    },

    modules: {
      create: (courseId, body) => d(api.post(`${A}/courses/${enc(courseId)}/modules`, body)),
      update: (id, body) => d(api.patch(`${A}/modules/${enc(id)}`, body)),
      remove: (id) => d(api.delete(`${A}/modules/${enc(id)}`)),
    },

    lessons: {
      create: (moduleId, body) => d(api.post(`${A}/modules/${enc(moduleId)}/lessons`, body)),
      update: (id, body) => d(api.patch(`${A}/lessons/${enc(id)}`, body)),
      remove: (id) => d(api.delete(`${A}/lessons/${enc(id)}`)),
    },

    resources: {
      create: (lessonId, body) => d(api.post(`${A}/lessons/${enc(lessonId)}/resources`, body)),
      remove: (id) => d(api.delete(`${A}/resources/${enc(id)}`)),
    },

    upload: (file, kind) =>
      d(api.post(`${A}/uploads`, toForm({}, { file }), { ...multipart, params: clean({ kind }) })),

    liveClasses: {
      list: (params) => whole(api.get(`${A}/live-classes`, { params: clean(params) })),
      create: (body) => d(api.post(`${A}/live-classes`, body)),
      update: (id, body) => d(api.patch(`${A}/live-classes/${enc(id)}`, body)),
      cancel: (id) => d(api.delete(`${A}/live-classes/${enc(id)}`)),
    },

    orders: (params) => whole(api.get(`${A}/orders`, { params: clean(params) })),
    enrollments: (params) => whole(api.get(`${A}/enrollments`, { params: clean(params) })),
    settings: {
      get: () => d(api.get(`${A}/settings`)),
      update: (body) => d(api.patch(`${A}/settings`, body)),
    },
  },
};

export const meetingApi = {
  create: (body) => d(api.post(`${M}/rooms`, body)),
  get: (id) => d(api.get(`${M}/rooms/${enc(id)}`)),
  update: (id, body) => d(api.patch(`${M}/rooms/${enc(id)}`, body)),
  start: (id) => d(api.post(`${M}/rooms/${enc(id)}/start`)),
  end: (id) => d(api.post(`${M}/rooms/${enc(id)}/end`)),
  cancel: (id) => d(api.post(`${M}/rooms/${enc(id)}/cancel`)),
  invite: (id, userId, role) => d(api.post(`${M}/rooms/${enc(id)}/invite`, { userId, ...(role ? { role } : {}) })),
  inviteEmail: (id, body) => d(api.post(`${M}/rooms/${enc(id)}/invite-email`, body)),
  remove: (id, userId) => d(api.delete(`${M}/rooms/${enc(id)}/participants/${enc(userId)}`)),
  joinToken: (id) => d(api.post(`${M}/rooms/${enc(id)}/join-token`)),
  hostToken: (id) => d(api.post(`${M}/rooms/${enc(id)}/host-token`)),
  leave: (id) => d(api.post(`${M}/rooms/${enc(id)}/leave`)),
  messages: (id) => d(api.get(`${M}/rooms/${enc(id)}/messages`)),
  waiting: (id) => d(api.get(`${M}/rooms/${enc(id)}/waiting`)),
  admit: (id, participantId) => d(api.post(`${M}/rooms/${enc(id)}/waiting/${enc(participantId)}/admit`)),
  reject: (id, participantId) => d(api.post(`${M}/rooms/${enc(id)}/waiting/${enc(participantId)}/reject`)),
};

export const meetingAdminApi = {
  overview: () => d(api.get(`${MA}/overview`)),
  list: (params) => whole(api.get(MA, { params: clean(params) })),
  get: (id) => d(api.get(`${MA}/${enc(id)}`)),
  create: (body) => d(api.post(MA, body)),
  update: (id, body) => d(api.patch(`${MA}/${enc(id)}`, body)),
  cancel: (id) => d(api.post(`${MA}/${enc(id)}/cancel`)),
  start: (id) => d(api.post(`${MA}/${enc(id)}/start`)),
  end: (id) => d(api.post(`${MA}/${enc(id)}/end`)),
  hostToken: (id) => d(api.post(`${MA}/${enc(id)}/host-token`)),
  invitations: (id) => d(api.get(`${MA}/${enc(id)}/invitations`)),
  inviteEmail: (id, body) => d(api.post(`${MA}/${enc(id)}/invitations`, body)),
  waiting: (id) => d(api.get(`${MA}/${enc(id)}/waiting`)),
  admit: (id, participantId) => d(api.post(`${MA}/${enc(id)}/waiting/${enc(participantId)}/admit`)),
  reject: (id, participantId) => d(api.post(`${MA}/${enc(id)}/waiting/${enc(participantId)}/reject`)),
  attendance: (id) => d(api.get(`${MA}/${enc(id)}/attendance`)),
  recordings: (id) => d(api.get(`${MA}/${enc(id)}/recordings`)),
  addRecording: (id, body) => d(api.post(`${MA}/${enc(id)}/recordings`, body)),
  removeParticipant: (id, userId) => d(api.delete(`${MA}/${enc(id)}/participants/${enc(userId)}`)),
};

export const meetingPublicApi = {
  get: (code) => d(api.get(`${MP}/${enc(code)}`)),
  join: (code, body) => d(api.post(`${MP}/${enc(code)}/join`, body)),
  waitingStatus: (waitToken) => d(api.get(`${MP}/requests/${enc(waitToken)}`)),
};
