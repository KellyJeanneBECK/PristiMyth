export interface PublicUser {
  id: string;
  pseudo: string;
  email: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
}
