import axios from 'axios';

// API methods below already include the /api prefix.
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8081';

const axiosClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
axiosClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export const SESSION_NOTICE_KEY = 'sessionNotice';

// Response interceptor to handle errors
axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // M6 / BUG-05: the server answers 401 when the saved login is no longer valid
            // (account deactivated, deleted or re-roled, or the token is expired or broken).
            // Sign out and tell the login page why.
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            try {
                sessionStorage.setItem(SESSION_NOTICE_KEY,
                    error.response?.data?.message || 'Your session is no longer valid. Please sign in again.');
            } catch { /* storage unavailable */ }
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth API
export const authAPI = {
    login: (credentials) => axiosClient.post('/api/auth/login', credentials),
    register: (userData) => axiosClient.post('/api/auth/register', userData),
};

// Users API (Admin)
export const usersAPI = {
    getAll: () => axiosClient.get('/api/admin/users'),
    getById: (id) => axiosClient.get(`/api/admin/users/${id}`),
    create: (userData) => axiosClient.post('/api/admin/users', userData),
    update: (id, userData) => axiosClient.put(`/api/admin/users/${id}`, userData),
    delete: (id) => axiosClient.delete(`/api/admin/users/${id}`),
    deactivate: (id) => axiosClient.post(`/api/admin/users/${id}/deactivate`),
    activate: (id) => axiosClient.post(`/api/admin/users/${id}/activate`),
    getInstructors: () => axiosClient.get('/api/admin/users/instructors'),
    getStudents: () => axiosClient.get('/api/admin/users/students'),
    getByRole: (role) => axiosClient.get(`/api/admin/users/role/${role}`),
};

// Courses API (Admin)
export const coursesAPI = {
    getAll: () => axiosClient.get('/api/admin/courses'),
    getById: (id) => axiosClient.get(`/api/admin/courses/${id}`),
    create: (courseData) => axiosClient.post('/api/admin/courses', courseData),
    update: (id, courseData) => axiosClient.put(`/api/admin/courses/${id}`, courseData),
    delete: (id) => axiosClient.delete(`/api/admin/courses/${id}`),
};

// Sections API (Admin)
export const sectionsAPI = {
    getAll: () => axiosClient.get('/api/admin/sections'),
    getById: (id) => axiosClient.get(`/api/admin/sections/${id}`),
    create: (sectionData) => axiosClient.post('/api/admin/sections', sectionData),
    update: (id, sectionData) => axiosClient.put(`/api/admin/sections/${id}`, sectionData),
    delete: (id) => axiosClient.delete(`/api/admin/sections/${id}`),
    // M5 / MR-07: current waiting-list queue for one section
    getWaitlist: (id) => axiosClient.get(`/api/admin/sections/${id}/waitlist`),
};

// Instructor API
export const instructorAPI = {
    getSections: () => axiosClient.get('/api/instructor/sections'),
    getSectionById: (id) => axiosClient.get(`/api/instructor/sections/${id}`),
    getSectionStudents: (sectionId) => axiosClient.get(`/api/instructor/sections/${sectionId}/students`),
    // Session & Attendance
    getSessions: (sectionId) => axiosClient.get(`/api/sections/${sectionId}/sessions`),
    generateSessions: (sectionId, startDate) => axiosClient.post(`/api/sections/${sectionId}/sessions/week`, null, { params: { startDate } }),
    getSessionAttendance: (sessionId) => axiosClient.get(`/api/sessions/${sessionId}/attendance`),
    markAttendance: (sessionId, records) => axiosClient.post(`/api/sessions/${sessionId}/attendance`, records),
    
    getAssignments: () => axiosClient.get('/api/instructor/assignments'),
    getSectionAssignments: (sectionId) => axiosClient.get(`/api/instructor/sections/${sectionId}/assignments`),
    createAssignment: (assignmentData) => axiosClient.post('/api/instructor/assignments', assignmentData),
    updateAssignment: (id, assignmentData) => axiosClient.put(`/api/instructor/assignments/${id}`, assignmentData),
    deleteAssignment: (id) => axiosClient.delete(`/api/instructor/assignments/${id}`),
    getSubmissions: (assignmentId) => axiosClient.get(`/api/instructor/assignments/${assignmentId}/submissions`),
    recordGrades: (gradesData) => axiosClient.post('/api/instructor/grades', gradesData),
};

// Student API
export const studentAPI = {
    getAvailableSections: () => axiosClient.get('/api/student/sections/available'),
    getEnrollments: () => axiosClient.get('/api/student/enrollments'),
    getAllEnrollments: () => axiosClient.get('/api/student/enrollments/all'),
    enroll: (sectionId) => axiosClient.post('/api/student/enrollments', { sectionId }),
    dropCourse: (enrollmentId) => axiosClient.post(`/api/student/enrollments/${enrollmentId}/drop`),
    // M5 / MR-07: waiting list
    getWaitlist: () => axiosClient.get('/api/student/waitlist'),
    joinWaitlist: (sectionId) => axiosClient.post('/api/student/waitlist', { sectionId }),
    leaveWaitlist: (entryId) => axiosClient.post(`/api/student/waitlist/${entryId}/cancel`),
    getAttendance: () => axiosClient.get('/api/student/attendance'),
    getAttendanceSummary: () => axiosClient.get('/api/student/attendance/summary'),
    getAssignments: () => axiosClient.get('/api/student/assignments'),
    getGrades: () => axiosClient.get('/api/student/grades'),
    getAcademicProgress: () => axiosClient.get('/api/student/academic-progress'),
    getAcademicProgressBySemester: (semester) => axiosClient.get(`/api/student/academic-progress/semester/${semester}`),
};

// Public site content (no sign-in needed)
export const publicAPI = {
    getSiteContent: () => axiosClient.get('/api/public/site-content'),
};

// Admin: editable sign-in / sign-up text
export const contentAPI = {
    get: () => axiosClient.get('/api/admin/site-content'),
    update: (values) => axiosClient.put('/api/admin/site-content', values),
};

export const announcementsAPI = {
    getActive: () => axiosClient.get('/api/announcements'),
    getAll: () => axiosClient.get('/api/admin/announcements'),
    create: (body) => axiosClient.post('/api/admin/announcements', body),
    update: (id, body) => axiosClient.put(`/api/admin/announcements/${id}`, body),
    delete: (id) => axiosClient.delete(`/api/admin/announcements/${id}`),
};

export const notificationsAPI = {
    list: (limit = 10) => axiosClient.get('/api/notifications', { params: { limit } }),
    markRead: (id) => axiosClient.post(`/api/notifications/${id}/read`),
    markAllRead: () => axiosClient.post('/api/notifications/read-all'),
};

export const reviewsAPI = {
    list: (courseId) => axiosClient.get(`/api/courses/${courseId}/reviews`),
    save: (courseId, body) => axiosClient.post(`/api/student/courses/${courseId}/review`, body),
    remove: (courseId) => axiosClient.delete(`/api/student/courses/${courseId}/review`),
    adminDelete: (id) => axiosClient.delete(`/api/admin/reviews/${id}`),
};

export const insightsAPI = {
    get: () => axiosClient.get('/api/admin/insights'),
};

// Demo payments: no real money is charged
export const billingAPI = {
    statement: () => axiosClient.get('/api/student/billing'),
    pay: (body) => axiosClient.post('/api/student/billing/pay', body),
    receipt: (receiptNumber) => axiosClient.get(`/api/student/billing/receipts/${encodeURIComponent(receiptNumber)}`),
};

export const adminBillingAPI = {
    overview: () => axiosClient.get('/api/admin/billing'),
    updateSettings: (body) => axiosClient.put('/api/admin/billing/settings', body),
};

export default axiosClient;
