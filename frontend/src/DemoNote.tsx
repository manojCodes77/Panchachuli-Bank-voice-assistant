/** Only for IDENTITY_MODE=sample on the server. Shown on the home page and in the chat, before anyone types an ID number. */
export default function DemoNote() {
  return (
    <p className="bg-[#fff3c9] px-5 py-2 text-center text-[15px] text-pine">
      <strong>Demo only. Please do not enter real details.</strong> Use a made-up mobile number, Aadhaar{' '}
      <span className="whitespace-nowrap">234567890123</span> and PAN ABCDE1234F.
    </p>
  )
}
