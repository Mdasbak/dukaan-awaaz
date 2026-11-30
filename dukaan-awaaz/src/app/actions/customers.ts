'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getKolkataDateString } from '@/lib/date';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { extractFieldErrors } from '@/lib/validators/auth';
import {
  customerIdSchema,
  customerSchema,
  repaymentSchema,
} from '@/lib/validators/customers';

export type CustomerMutationState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  customerId?: string;
  fieldErrors?: Partial<Record<'name' | 'phone' | 'notes', string>>;
};

export type DeleteCustomerState = {
  status: 'idle' | 'error';
  message?: string;
};

export type RepaymentActionState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  remainingBalance?: number;
  rpcMissing?: boolean;
  fieldErrors?: Partial<
    Record<'customerId' | 'amount' | 'paymentMethod' | 'paymentDate', string>
  >;
};

function toKolkataPaidAtIso(paymentDateYmd: string): string {
  const todayYmd = getKolkataDateString();
  if (paymentDateYmd === todayYmd) {
    return new Date().toISOString();
  }
  // Anchor historical date selections to 12:00 PM IST so they stay on the exact IST day.
  return new Date(`${paymentDateYmd}T12:00:00.000+05:30`).toISOString();
}

export async function createCustomerAction(
  _prevState: CustomerMutationState,
  formData: FormData,
): Promise<CustomerMutationState> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const raw = {
    name: String(formData.get('name') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    notes: String(formData.get('notes') ?? ''),
  };

  const parsed = customerSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('customers')
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      notes: parsed.data.notes,
    })
    .select('id')
    .single();

  if (error || !data) {
    return {
      status: 'error',
      message: 'Could not save customer. Please try again.',
    };
  }

  revalidatePath('/customers');
  revalidatePath('/');

  return {
    status: 'success',
    customerId: data.id,
    message: `${parsed.data.name} added to your customer directory.`,
  };
}

export async function updateCustomerAction(
  _prevState: CustomerMutationState,
  formData: FormData,
): Promise<CustomerMutationState> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const customerIdParsed = customerIdSchema.safeParse(
    String(formData.get('customerId') ?? ''),
  );
  if (!customerIdParsed.success) {
    return {
      status: 'error',
      message: 'Invalid customer identifier.',
    };
  }

  const raw = {
    name: String(formData.get('name') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    notes: String(formData.get('notes') ?? ''),
  };

  const parsed = customerSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('customers')
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
      notes: parsed.data.notes,
    })
    .eq('id', customerIdParsed.data)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) {
    return {
      status: 'error',
      message: 'Unable to update customer details right now.',
    };
  }

  if (!data) {
    return {
      status: 'error',
      message: 'Customer not found or you do not have permission to edit it.',
    };
  }

  revalidatePath('/customers');
  revalidatePath(`/customers/${customerIdParsed.data}`);
  revalidatePath('/');

  return {
    status: 'success',
    customerId: data.id,
    message: 'Customer details updated.',
  };
}

export async function deleteCustomerAction(
  _prevState: DeleteCustomerState,
  formData: FormData,
): Promise<DeleteCustomerState> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const customerIdParsed = customerIdSchema.safeParse(
    String(formData.get('customerId') ?? ''),
  );
  if (!customerIdParsed.success) {
    return {
      status: 'error',
      message: 'Invalid customer identifier.',
    };
  }

  const customerId = customerIdParsed.data;
  const supabase = await createClient();

  // Verify customer ownership first
  const { data: ownedCustomer, error: customerError } = await supabase
    .from('customers')
    .select('id')
    .eq('id', customerId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (customerError) {
    return {
      status: 'error',
      message: 'Unable to verify customer record before deletion.',
    };
  }

  if (!ownedCustomer) {
    return {
      status: 'error',
      message: 'Customer not found or access denied.',
    };
  }

  // Block deletion whenever any transactions or repayments exist
  const [txCountRes, repaymentCountRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('customer_id', customerId),
    supabase
      .from('repayments')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('customer_id', customerId),
  ]);

  if (txCountRes.error || repaymentCountRes.error) {
    return {
      status: 'error',
      message: 'Unable to verify financial history. Deletion aborted for safety.',
    };
  }

  const txCount = txCountRes.count ?? 0;
  const repaymentCount = repaymentCountRes.count ?? 0;

  if (txCount > 0 || repaymentCount > 0) {
    return {
      status: 'error',
      message: `Cannot delete customer because ${txCount} transaction(s) and ${repaymentCount} repayment(s) exist. Financial history is preserved and cannot be deleted.`,
    };
  }

  const { error: deleteError } = await supabase
    .from('customers')
    .delete()
    .eq('id', customerId)
    .eq('user_id', user.id);

  if (deleteError) {
    return {
      status: 'error',
      message: 'Could not delete customer. Please try again.',
    };
  }

  revalidatePath('/customers');
  revalidatePath('/');
  redirect('/customers');
}

export async function recordRepaymentAction(
  _prevState: RepaymentActionState,
  formData: FormData,
): Promise<RepaymentActionState> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const raw = {
    customerId: String(formData.get('customerId') ?? ''),
    amount: String(formData.get('amount') ?? ''),
    paymentMethod: String(formData.get('paymentMethod') ?? ''),
    paymentDate: String(formData.get('paymentDate') ?? ''),
  };

  const parsed = repaymentSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();

  // Verify customer ownership explicitly before calling RPC
  const { data: ownedCustomer, error: ownershipError } = await supabase
    .from('customers')
    .select('id, name')
    .eq('id', parsed.data.customerId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (ownershipError) {
    return {
      status: 'error',
      message: 'Unable to verify customer record right now.',
    };
  }

  if (!ownedCustomer) {
    return {
      status: 'error',
      message: 'Customer not found or access denied.',
    };
  }

  const paidAtIso = toKolkataPaidAtIso(parsed.data.paymentDate);

  // Atomic balance check + insert via PostgreSQL RPC with row-level lock
  const { data, error } = await supabase.rpc('record_customer_repayment', {
    p_customer_id: parsed.data.customerId,
    p_amount: parsed.data.amount,
    p_payment_method: parsed.data.paymentMethod,
    p_paid_at: paidAtIso,
  });

  if (error) {
    const msg = error.message ?? '';
    const isRpcMissing =
      error.code === 'PGRST202' ||
      msg.toLowerCase().includes('could not find the function');

    if (isRpcMissing) {
      return {
        status: 'error',
        rpcMissing: true,
        message:
          'Atomic repayment RPC (record_customer_repayment) is not deployed in Supabase yet. Apply the approved SQL function to enable concurrency-safe repayments.',
      };
    }

    return {
      status: 'error',
      message:
        msg || 'Unable to record repayment. Please verify the outstanding balance and try again.',
    };
  }

  const resultRow = Array.isArray(data) ? data[0] : data;
  const rawRemaining: unknown =
    resultRow && typeof resultRow === 'object' && 'remaining_balance' in resultRow
      ? resultRow.remaining_balance
      : undefined;
  const parsedRemaining =
    typeof rawRemaining === 'number'
      ? rawRemaining
      : typeof rawRemaining === 'string' && rawRemaining.trim() !== ''
        ? Number(rawRemaining)
        : Number.NaN;
  const remainingBalance = Number.isFinite(parsedRemaining)
    ? parsedRemaining
    : undefined;

  revalidatePath('/customers');
  revalidatePath(`/customers/${parsed.data.customerId}`);
  revalidatePath('/voice');
  revalidatePath('/');

  return {
    status: 'success',
    remainingBalance,
    message: `Repayment recorded for ${ownedCustomer.name}.`,
  };
}
