import type { LanguagePreference } from '@/lib/validators/auth';

export type CustomerUICopy = {
  pageTitle: string;
  pageSubtitle: string;
  totalCustomers: string;
  totalOutstanding: string;
  searchPlaceholder: string;
  addCustomer: string;
  editCustomer: string;
  deleteCustomer: string;
  recordRepayment: string;
  customerNameLabel: string;
  phoneLabel: string;
  notesLabel: string;
  outstandingBalance: string;
  totalCreditGiven: string;
  totalRepayments: string;
  creditSalesTitle: string;
  repaymentsTitle: string;
  chronologicalHistoryTitle: string;
  emptyCustomersTitle: string;
  emptyCustomersBody: string;
  noSearchMatches: string;
  inconsistentWarningTitle: string;
  deleteBlockedHint: string;
  paymentMethodLabel: string;
  paymentDateLabel: string;
  repaymentAmountLabel: string;
};

const EN_COPY: CustomerUICopy = {
  pageTitle: 'Customers & Udhaar Ledger',
  pageSubtitle: 'Track customer credit balances, history, and repayments.',
  totalCustomers: 'Total Customers',
  totalOutstanding: 'Total Outstanding Udhaar',
  searchPlaceholder: 'Search by customer name or phone...',
  addCustomer: 'Add Customer',
  editCustomer: 'Edit Customer',
  deleteCustomer: 'Delete Customer',
  recordRepayment: 'Record Repayment',
  customerNameLabel: 'Customer name',
  phoneLabel: 'Phone number (optional)',
  notesLabel: 'Notes (optional)',
  outstandingBalance: 'Outstanding Balance',
  totalCreditGiven: 'Total Credit Given',
  totalRepayments: 'Total Repayments',
  creditSalesTitle: 'Credit Sales (Udhaar)',
  repaymentsTitle: 'Repayments Received',
  chronologicalHistoryTitle: 'Chronological Ledger History',
  emptyCustomersTitle: 'No customers added yet',
  emptyCustomersBody:
    'Add your regular kirana customers to start tracking udhaar credit and repayments.',
  noSearchMatches: 'No customers match your search.',
  inconsistentWarningTitle: 'Ledger balance discrepancy detected',
  deleteBlockedHint:
    'Customers with credit sales, transactions, or repayments cannot be deleted to preserve financial history.',
  paymentMethodLabel: 'Payment method',
  paymentDateLabel: 'Payment date (IST)',
  repaymentAmountLabel: 'Repayment amount (₹)',
};

const TA_COPY: CustomerUICopy = {
  pageTitle: 'வாடிக்கையாளர்கள் & கடன் பதிவேடு',
  pageSubtitle: 'வாடிக்கையாளர் கடன் பாக்கி, வரலாறு மற்றும் திருப்பிச் செலுத்தல்களைக் கண்காணிக்கவும்.',
  totalCustomers: 'மொத்த வாடிக்கையாளர்கள்',
  totalOutstanding: 'மொத்த நிலுவைக் கடன்',
  searchPlaceholder: 'பெயர் அல்லது தொலைபேசி மூலம் தேடுங்கள்...',
  addCustomer: 'வாடிக்கையாளர் சேர்க்க',
  editCustomer: 'விவரங்களைத் திருத்த',
  deleteCustomer: 'வாடிக்கையாளரை நீக்க',
  recordRepayment: 'கடன் வரவு பதிவு',
  customerNameLabel: 'வாடிக்கையாளர் பெயர்',
  phoneLabel: 'தொலைபேசி எண் (விருப்பம்)',
  notesLabel: 'குறிப்புகள் (விருப்பம்)',
  outstandingBalance: 'நிலுவைத் தொகை',
  totalCreditGiven: 'மொத்த கடன் விற்பனை',
  totalRepayments: 'மொத்த வரவு',
  creditSalesTitle: 'கடன் விற்பனைகள்',
  repaymentsTitle: 'பெறப்பட்ட வரவுகள்',
  chronologicalHistoryTitle: 'காலவரிசை கடன் வரலாறு',
  emptyCustomersTitle: 'வாடிக்கையாளர்கள் இன்னும் சேர்க்கப்படவில்லை',
  emptyCustomersBody:
    'கடன் மற்றும் வரவுகளைக் கண்காணிக்க உங்கள் வாடிக்கையாளர்களைச் சேர்க்கவும்.',
  noSearchMatches: 'தேடலுக்குப் பொருந்தும் வாடிக்கையாளர்கள் இல்லை.',
  inconsistentWarningTitle: 'கணக்கு இருப்பு முரண்பாடு கண்டறியப்பட்டது',
  deleteBlockedHint:
    'கடன் அல்லது வரவு பதிவுகள் உள்ள வாடிக்கையாளர்களை நிதி வரலாற்றைப் பாதுகாக்க நீக்க முடியாது.',
  paymentMethodLabel: 'பணம் செலுத்தும் முறை',
  paymentDateLabel: 'செலுத்திய தேதி (IST)',
  repaymentAmountLabel: 'வரவு தொகை (₹)',
};

export function getCustomerUICopy(language: LanguagePreference): CustomerUICopy {
  return language === 'ta' ? TA_COPY : EN_COPY;
}

