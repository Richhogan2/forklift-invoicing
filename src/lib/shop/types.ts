export type LaborLine = {
  id: string;
  description: string;
  hours: number;
  rate: number;
  addedBy: string;
  addedAt?: string;
  warranty?: boolean;
  afterHours?: boolean;
};

export type ShopSettings = {
  shopName: string;
  shopPhone: string;
  shopEmail: string;
  laborRate: number;
  afterHoursRate: number;
  taxPercent: number;
  nextNumber: number;
  nextPo: number;
  docPrefix: string;
};