import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityLogRecord,
  NotificationRecord,
  ParentRecord,
  ParentWithSecretRecord,
  PublicWebsiteSnapshot,
  SchoolSnapshot,
  SystemCapabilities,
  UserAccountRecord,
  UserAccountWithSecret,
} from '../shared/types.ts';
import { SCHOOL_TRADES } from '../shared/types.ts';
import { createInitialSeedData, type FullStoreState } from './seedData.ts';
import { getAfricasTalkingConfig } from './sms.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'garden-link-db.json');

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  let validUrl = false;
  if (url) {
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === 'https:';
    } catch {
      validUrl = false;
    }
  }
  return {
    configured: Boolean(validUrl && key),
    url,
    key,
  };
}

export function getSystemCapabilities(): SystemCapabilities {
  const supa = getSupabaseConfig();
  const at = getAfricasTalkingConfig();
  return {
    storageBackend: supa.configured ? 'supabase' : 'local_store',
    supabaseConfigured: supa.configured,
    africasTalkingConfigured: at.configured,
    africasTalkingMode: at.mode,
  };
}

function readState(): FullStoreState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createInitialSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as FullStoreState;
    if (!Array.isArray(parsed.users) || !Array.isArray(parsed.classes)) {
      const seed = createInitialSeedData();
      fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    return parsed;
  } catch {
    const seed = createInitialSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

function writeState(state: FullStoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

async function syncToSupabaseBestEffort(table: string, payload: Record<string, unknown>) {
  const supa = getSupabaseConfig();
  if (!supa.configured) return;
  try {
    await fetch(`${supa.url}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: supa.key,
        Authorization: `Bearer ${supa.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn(`Supabase sync (${table}) skipped:`, err);
  }
}

export function sanitizeParent(p: ParentWithSecretRecord): ParentRecord {
  const { passcodeHash: _h, passcodeSalt: _s, ...pub } = p;
  return pub;
}

export function sanitizeUser(u: UserAccountWithSecret): UserAccountRecord {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = u;
  return pub;
}

export const schoolRepository = {
  getState(): FullStoreState {
    return readState();
  },

  mutate(updater: (state: FullStoreState) => void): FullStoreState {
    const state = readState();
    updater(state);
    writeState(state);
    return state;
  },

  getSnapshot(): SchoolSnapshot {
    const state = readState();
    return {
      users: state.users.map(sanitizeUser),
      parents: state.parents.map(sanitizeParent),
      students: state.students,
      academicYears: state.academicYears,
      academicTerms: state.academicTerms,
      classes: state.classes,
      modules: state.modules,
      assessments: state.assessments,
      marks: state.marks,
      markCorrections: state.markCorrections,
      teachingTimetable: state.teachingTimetable,
      examTimetable: state.examTimetable,
      attendanceRecords: state.attendanceRecords,
      attendanceSubmissions: state.attendanceSubmissions,
      learningMaterials: state.learningMaterials,
      assignments: state.assignments,
      assignmentSubmissions: state.assignmentSubmissions,
      teacherProgressReports: state.teacherProgressReports,
      nationalExamCandidates: state.nationalExamCandidates,
      excellencePublications: state.excellencePublications,
      feeStructures: state.feeStructures,
      feePayments: state.feePayments,
      feeAdjustments: state.feeAdjustments,
      canteenProducts: state.canteenProducts,
      canteenSales: state.canteenSales,
      canteenStockMovements: state.canteenStockMovements,
      permissions: state.permissions,
      disciplineRecords: state.disciplineRecords,
      welfareRecords: state.welfareRecords,
      patronActivities: state.patronActivities,
      parentSuggestions: state.parentSuggestions,
      announcements: state.announcements,
      website: state.website,
      notifications: state.notifications,
      activityLogs: state.activityLogs,
      smsLogs: state.smsLogs,
      capabilities: getSystemCapabilities(),
    };
  },

  getPublicWebsiteSnapshot(): PublicWebsiteSnapshot {
    const state = readState();
    // Section 14.3: Never expose private academic records or student registration numbers publicly!
    const tradeStats = SCHOOL_TRADES.map((trade) => {
      const matching = state.students.filter(
        (s) => s.trade === trade && s.studentStatus === 'active'
      );
      const levels = Array.from(new Set(matching.map((m) => m.levelName))).sort();
      return {
        trade,
        activeStudents: matching.length,
        levels: levels.length > 0 ? levels : ['Level 3', 'Level 4', 'Level 5'],
      };
    });

    return {
      website: state.website,
      announcements: state.announcements.filter((a) => a.publishedToWebsite),
      excellencePublications: state.excellencePublications,
      tradeStats,
    };
  },

  appendAuditAndNotification(
    state: FullStoreState,
    params: {
      audit?: Omit<ActivityLogRecord, 'id' | 'createdAt'>;
      notification?: Omit<NotificationRecord, 'id' | 'isReadByIds' | 'createdAt'>;
    }
  ) {
    const nowIso = new Date().toISOString();
    if (params.audit) {
      state.activityLogs.unshift({
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...params.audit,
        createdAt: nowIso,
      });
    }
    if (params.notification) {
      state.notifications.unshift({
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...params.notification,
        isReadByIds: [],
        createdAt: nowIso,
      });
    }
  },

  syncParentSupabase(parent: ParentWithSecretRecord) {
    void syncToSupabaseBestEffort('parents', {
      full_name: parent.fullName,
      phone_number: parent.phoneNumber,
      secondary_phone: parent.secondaryPhone,
      email: parent.email,
      relationship: parent.relationship,
      national_id: parent.nationalId,
      home_district: parent.homeDistrict,
      home_sector: parent.homeSector,
      home_cell: parent.homeCell,
      home_village: parent.homeVillage,
      passcode_hash: parent.passcodeHash,
      passcode_salt: parent.passcodeSalt,
    });
  },
};
