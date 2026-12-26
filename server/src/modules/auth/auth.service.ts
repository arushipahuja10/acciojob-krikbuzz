import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { User, UserRole } from '@krikbuzz/shared';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  firebaseLookupIdToken,
  firebaseSignIn,
  firebaseSignUp,
  getFirebaseAdminAuth,
  isFirebaseConfigured,
} from './firebase.js';

interface DbUserRow {
  id: string;
  firebase_uid: string | null;
  email: string;
  name: string;
  password_hash: string | null;
  role: UserRole;
}

function toPublicUser(row: DbUserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
  };
}

function resolveRoleForEmail(email: string): UserRole {
  return env.adminEmailSet.has(email.toLowerCase()) ? 'admin' : 'fan';
}

function signLocalToken(user: User): string {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, role: user.role },
    env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export async function signupUser(input: {
  email: string;
  password: string;
  name: string;
}): Promise<{ token: string; user: User }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const role = resolveRoleForEmail(email);

  if (isFirebaseConfigured()) {
    try {
      const fb = await firebaseSignUp(email, input.password, name);
      const { rows } = await pool.query<DbUserRow>(
        `INSERT INTO users (firebase_uid, email, name, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE
           SET firebase_uid = EXCLUDED.firebase_uid,
               name = EXCLUDED.name
         RETURNING id, firebase_uid, email, name, password_hash, role`,
        [fb.localId, email, name, role]
      );
      return { token: fb.idToken, user: toPublicUser(rows[0]) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Signup failed';
      if (msg.includes('EMAIL_EXISTS')) {
        throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
      }
      throw new AppError(400, msg, 'FIREBASE_SIGNUP_ERROR');
    }
  }

  // Local JWT fallback when AUTH_MODE=local
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const { rows } = await pool.query<DbUserRow>(
    `INSERT INTO users (email, name, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, firebase_uid, email, name, password_hash, role`,
    [email, name, passwordHash, role]
  );
  const user = toPublicUser(rows[0]);
  return { token: signLocalToken(user), user };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  const email = input.email.trim().toLowerCase();

  if (isFirebaseConfigured()) {
    try {
      const fb = await firebaseSignIn(email, input.password);
      const { rows } = await pool.query<DbUserRow>(
        `INSERT INTO users (firebase_uid, email, name, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE
           SET firebase_uid = COALESCE(users.firebase_uid, EXCLUDED.firebase_uid)
         RETURNING id, firebase_uid, email, name, password_hash, role`,
        [fb.localId, email, fb.displayName ?? email.split('@')[0], resolveRoleForEmail(email)]
      );
      return { token: fb.idToken, user: toPublicUser(rows[0]) };
    } catch {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }
  }

  // Local JWT fallback
  const { rows } = await pool.query<DbUserRow>(
    `SELECT id, firebase_uid, email, name, password_hash, role
     FROM users WHERE email = $1`,
    [email]
  );
  const row = rows[0];
  if (!row || !row.password_hash) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(input.password, row.password_hash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const user = toPublicUser(row);
  return { token: signLocalToken(user), user };
}

export async function loginWithGoogleIdToken(
  idToken: string
): Promise<{ token: string; user: User }> {
  let uid: string;
  let email: string;
  let displayName: string;

  if (isFirebaseConfigured()) {
    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
      uid = decoded.uid;
      email = (decoded.email ?? '').toLowerCase();
      displayName = decoded.name ?? email.split('@')[0] ?? 'Fan';
    } catch {
      throw new AppError(401, 'Invalid Google Firebase token', 'UNAUTHORIZED');
    }
  } else if (env.FIREBASE_API_KEY) {
    try {
      const fbUser = await firebaseLookupIdToken(idToken);
      uid = fbUser.localId;
      email = fbUser.email.toLowerCase();
      displayName = fbUser.displayName ?? email.split('@')[0] ?? 'Fan';
    } catch {
      throw new AppError(401, 'Invalid Google Firebase token', 'UNAUTHORIZED');
    }
  } else {
    throw new AppError(
      503,
      'Firebase server configuration missing for Google sign-in',
      'FIREBASE_NOT_CONFIGURED'
    );
  }

  if (!email) {
    throw new AppError(400, 'Google account did not provide an email');
  }

  const role = resolveRoleForEmail(email);
  const { rows } = await pool.query<DbUserRow>(
    `INSERT INTO users (firebase_uid, email, name, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE
       SET firebase_uid = COALESCE(users.firebase_uid, EXCLUDED.firebase_uid),
           name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name)
     RETURNING id, firebase_uid, email, name, password_hash, role`,
    [uid, email, displayName, role]
  );

  const user = toPublicUser(rows[0]);
  const token = isFirebaseConfigured() ? idToken : signLocalToken(user);
  return { token, user };
}

export async function verifyBearerToken(token: string): Promise<User> {
  if (isFirebaseConfigured()) {
    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
      const email = (decoded.email ?? '').toLowerCase();
      const { rows } = await pool.query<DbUserRow>(
        `SELECT id, firebase_uid, email, name, password_hash, role
         FROM users WHERE firebase_uid = $1 OR email = $2`,
        [decoded.uid, email]
      );
      if (rows[0]) {
        return toPublicUser(rows[0]);
      }
      // Auto-provision user if created directly via Firebase client SDK
      const role = resolveRoleForEmail(email);
      const inserted = await pool.query<DbUserRow>(
        `INSERT INTO users (firebase_uid, email, name, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, firebase_uid, email, name, password_hash, role`,
        [decoded.uid, email, decoded.name ?? email.split('@')[0] ?? 'Fan', role]
      );
      return toPublicUser(inserted.rows[0]);
    } catch {
      throw new AppError(401, 'Invalid or expired token', 'UNAUTHORIZED');
    }
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as {
      sub: string;
      email: string;
      name: string;
      role: UserRole;
    };
    const { rows } = await pool.query<DbUserRow>(
      `SELECT id, firebase_uid, email, name, password_hash, role
       FROM users WHERE id = $1`,
      [payload.sub]
    );
    if (!rows[0]) {
      throw new AppError(401, 'User no longer exists', 'UNAUTHORIZED');
    }
    return toPublicUser(rows[0]);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'Invalid or expired token', 'UNAUTHORIZED');
  }
}
