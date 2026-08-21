const DEFAULT_FASTAPI_URL = "http://127.0.0.1:8000";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON request body." }, { status: 400 });
  }

  const baseUrl = (process.env.FASTAPI_URL ?? DEFAULT_FASTAPI_URL).replace(/\/$/, "");

  try {
    const response = await fetch(`${baseUrl}/transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const responseBody = await response.text();

    return new Response(responseBody, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return Response.json({ detail: "The transcription service is unavailable." }, { status: 502 });
  }
}
