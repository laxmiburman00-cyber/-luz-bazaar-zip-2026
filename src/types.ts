export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar: string;
  city?: string;
  state?: string;
  gender?: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  addressLine?: string;
  pincode?: string;
  country?: string;
  role: 'shopper' | 'admin';
  isVerified?: boolean;
  rewardPoints?: number;
  createdAt: string;
}
