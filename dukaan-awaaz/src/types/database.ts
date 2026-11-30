/**
 * Database types for Dukaan Awaaz (Supabase PostgreSQL).
 *
 * Matches the deployed tables (`profiles`, `customers`, `transactions`,
 * `repayments`, `voice_logs`) and views (`customer_balances`,
 * `daily_business_summary`).
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TransactionType = 'sale' | 'credit_sale' | 'expense';
export type SupportedLanguage = 'en' | 'ta' | 'both';

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name?: string | null;
          shop_name: string | null;
          preferred_language: string;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          shop_name?: string | null;
          preferred_language?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          shop_name?: string | null;
          preferred_language?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          phone: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'customers_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          customer_id: string | null;
          transaction_type: TransactionType;
          amount: number;
          description: string | null;
          payment_method: string | null;
          source: string | null;
          raw_transcript: string | null;
          occurred_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          customer_id?: string | null;
          transaction_type: TransactionType;
          amount: number;
          description?: string | null;
          payment_method?: string | null;
          source?: string | null;
          raw_transcript?: string | null;
          occurred_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          customer_id?: string | null;
          transaction_type?: TransactionType;
          amount?: number;
          description?: string | null;
          payment_method?: string | null;
          source?: string | null;
          raw_transcript?: string | null;
          occurred_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      repayments: {
        Row: {
          id: string;
          user_id: string;
          customer_id: string;
          transaction_id: string | null;
          amount: number;
          payment_method: string | null;
          paid_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          customer_id: string;
          transaction_id?: string | null;
          amount: number;
          payment_method?: string | null;
          paid_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          customer_id?: string;
          transaction_id?: string | null;
          amount?: number;
          payment_method?: string | null;
          paid_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'repayments_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'repayments_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'repayments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      voice_logs: {
        Row: {
          id: string;
          user_id: string;
          transcript: string;
          language: string;
          detected_intent: string | null;
          parsed_payload: Json | null;
          status: string;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          transcript: string;
          language?: string;
          detected_intent?: string | null;
          parsed_payload?: Json | null;
          status?: string;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          transcript?: string;
          language?: string;
          detected_intent?: string | null;
          parsed_payload?: Json | null;
          status?: string;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'voice_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      customer_balances: {
        Row: {
          customer_id: string;
          user_id: string;
          customer_name: string;
          phone: string | null;
          total_credit: number;
          total_repaid: number;
          outstanding_balance: number;
          last_transaction_at: string | null;
        };
        Relationships: Relationship[];
      };
      daily_business_summary: {
        Row: {
          user_id: string;
          business_date: string;
          cash_sales: number;
          credit_sales: number;
          total_sales: number;
          expenses: number;
          repayments_collected: number;
          net_cash_flow: number;
        };
        Relationships: Relationship[];
      };
    };
    Functions: {
      record_customer_repayment: {
        Args: {
          p_customer_id: string;
          p_amount: number;
          p_payment_method: string;
          p_paid_at: string;
        };
        Returns: {
          id: string;
          customer_id: string;
          amount: number | string;
          payment_method: string;
          paid_at: string;
          remaining_balance: number | string;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type TableName = keyof Database['public']['Tables'];
export type ViewName = keyof Database['public']['Views'];

export type TableRow<T extends TableName> =
  Database['public']['Tables'][T]['Row'];
export type TableInsert<T extends TableName> =
  Database['public']['Tables'][T]['Insert'];
export type TableUpdate<T extends TableName> =
  Database['public']['Tables'][T]['Update'];
export type ViewRow<T extends ViewName> =
  Database['public']['Views'][T]['Row'];
