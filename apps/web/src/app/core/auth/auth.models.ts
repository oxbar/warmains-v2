export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  roles: string[];
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export interface RegisterPayload {
  username: string;
  displayName: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}
