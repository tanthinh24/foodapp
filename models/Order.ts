// models/Order.ts
import type { BankPaymentInfo } from "./BankPaymentInfo";
import type { Food } from "./Food";

// models/Order.ts
export interface Order {
  id: string;
  items: Food[];
  total: number;
  tax: number;
  deliveryFee: number;
  status: string;
  userId: string;
  userName?: string | null;
  address: string;
  paymentMethod: string;
  bankPaymentInfo?: BankPaymentInfo | null;
  createdAt: any;       
 
  
}