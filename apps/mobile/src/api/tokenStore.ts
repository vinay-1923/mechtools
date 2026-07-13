import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser } from '../types';

const ACCESS_TOKEN_KEY = '@mechtools/accessToken';
const REFRESH_TOKEN_KEY = '@mechtools/refreshToken';
const USER_KEY = '@mechtools/user';

interface Session {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

let accessToken: string | null = null;
let refreshToken: string | null = null;

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export const tokenStore = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => refreshToken,

  /** Loads persisted session (if any) into memory. Call once on app boot. */
  async hydrate(): Promise<{ user: AuthUser } | null> {
    const [storedAccess, storedRefresh, storedUser] = await AsyncStorage.multiGet([
      ACCESS_TOKEN_KEY,
      REFRESH_TOKEN_KEY,
      USER_KEY,
    ]).then((entries) => entries.map(([, value]) => value));

    if (!storedAccess || !storedRefresh || !storedUser) {
      return null;
    }
    accessToken = storedAccess;
    refreshToken = storedRefresh;
    try {
      return { user: JSON.parse(storedUser) as AuthUser };
    } catch {
      return null;
    }
  },

  async setSession(session: Session) {
    accessToken = session.accessToken;
    refreshToken = session.refreshToken;
    await AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, session.accessToken],
      [REFRESH_TOKEN_KEY, session.refreshToken],
      [USER_KEY, JSON.stringify(session.user)],
    ]);
  },

  async setTokens(tokens: { accessToken: string; refreshToken: string }) {
    accessToken = tokens.accessToken;
    refreshToken = tokens.refreshToken;
    await AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, tokens.accessToken],
      [REFRESH_TOKEN_KEY, tokens.refreshToken],
    ]);
  },

  async clear() {
    accessToken = null;
    refreshToken = null;
    await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]);
  },

  /** Notify subscribers (AuthContext) that the session was force-invalidated. */
  onUnauthorized(listener: UnauthorizedListener) {
    unauthorizedListeners.add(listener);
    return () => {
      unauthorizedListeners.delete(listener);
    };
  },

  emitUnauthorized() {
    unauthorizedListeners.forEach((l) => l());
  },
};
