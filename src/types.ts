export interface TeamMember {
  id: string | number;
  name: string;
  role: string;
  photo: string;
  facebook?: string;
  instagram?: string;
  social?: {
    facebook: string;
    instagram: string;
  };
  order?: number;
  isDemo?: boolean;
  createdAt?: any;
}
