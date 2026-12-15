import { NextResponse, type NextRequest } from "next/server";

// Where Bachs sends the buyer after paying. Nothing is granted here; the signed webhook does that. The order page
// shows the buyer where things stand.
export function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? "";
  if (!/^ET[A-Z0-9]{8,40}$/.test(reference)) return NextResponse.redirect(new URL("/explore", request.url));
  return NextResponse.redirect(new URL(`/checkout/complete?order=${reference}`, request.url));
}
