export type AuthUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

export type AuthSession = {
  sessionId: string;
  user: AuthUser;
  roles: string[];
  permissions: string[];
  expiresAt: Date;
  lastActivityAt: Date;
};
