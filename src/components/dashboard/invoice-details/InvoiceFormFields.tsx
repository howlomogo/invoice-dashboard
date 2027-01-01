import type { PaymentTermsDays } from '@/invoices/invoiceTypes'
import { INVOICE_PLAN_OPTIONS, PAYMENT_TERMS_OPTIONS } from '@/invoices/invoiceFormOptions'

export type InvoiceFormValues = {
  customer: string
  email: string
  plan: string
  amount: string
  date: string
  paymentTermsDays: PaymentTermsDays
}

type InvoiceFormChangeHandlers = {
  [Key in keyof InvoiceFormValues]: (value: InvoiceFormValues[Key]) => void
}

type InvoiceFormFieldsProps = {
  values: InvoiceFormValues
  onChange: InvoiceFormChangeHandlers
  showPlanPlaceholder?: boolean
  customerPlaceholder?: string
  emailPlaceholder?: string
  amountPlaceholder?: string
}

export function InvoiceFormFields({
  values,
  onChange,
  showPlanPlaceholder = false,
  customerPlaceholder,
  emailPlaceholder,
  amountPlaceholder,
}: InvoiceFormFieldsProps) {
  return (
    <>
      <label>
        <span>Customer/company</span>
        <input required value={values.customer} onChange={(event) => onChange.customer(event.target.value)} placeholder={customerPlaceholder} />
      </label>
      <label>
        <span>Billing email</span>
        <input required type="email" value={values.email} onChange={(event) => onChange.email(event.target.value)} placeholder={emailPlaceholder} />
      </label>
      <label>
        <span>Plan/order</span>
        <select required value={values.plan} onChange={(event) => onChange.plan(event.target.value)}>
          {showPlanPlaceholder && <option value="" disabled>Choose a plan or order</option>}
          {INVOICE_PLAN_OPTIONS.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
        </select>
      </label>
      <div className="create-invoice-form-row">
        <label>
          <span>Amount</span>
          <input required type="number" min="0.01" step="0.01" value={values.amount} onChange={(event) => onChange.amount(event.target.value)} placeholder={amountPlaceholder} />
        </label>
        <label>
          <span>Issue date</span>
          <input required type="date" value={values.date} onChange={(event) => onChange.date(event.target.value)} />
        </label>
      </div>
      <label>
        <span>Payment terms</span>
        <select
          required
          value={values.paymentTermsDays}
          onChange={(event) => {
            const option = PAYMENT_TERMS_OPTIONS.find(({ days }) => days === Number(event.currentTarget.value))
            if (option) onChange.paymentTermsDays(option.days)
          }}
        >
          {PAYMENT_TERMS_OPTIONS.map((option) => <option key={option.days} value={option.days}>{option.label}</option>)}
        </select>
      </label>
    </>
  )
}
