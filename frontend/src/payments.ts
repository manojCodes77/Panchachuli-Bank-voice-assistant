export interface Payment {
  name: string
  detail: string
  amount: number // rupees, negative when money goes out
}

// Invented. Nothing on this page comes from the server.
export const SAMPLE_PAYMENTS: Payment[] = [
  { name: 'Munsiyari Kirana Store', detail: 'Groceries by UPI', amount: -1240 },
  { name: 'Mobile recharge', detail: 'UPI', amount: -299 },
  { name: 'From your other bank', detail: 'First deposit by IMPS', amount: 25000 },
  { name: 'Panchachuli Bank', detail: 'Welcome gift', amount: 500 },
]
