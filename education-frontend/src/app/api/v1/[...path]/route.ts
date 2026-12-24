import { NextRequest, NextResponse } from "next/server";

const ACCESS_COOKIE = "dmk_access";
const REFRESH_COOKIE = "dmk_refresh";
const ACCESS_SECONDS = 24 * 60 * 60;
const REFRESH_SECONDS = 7 * 24 * 60 * 60;

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  const route = path.join("/");
  const method = request.method;
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(method);
  if (mutation) {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json({ success: false, message: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
    }
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return NextResponse.json({ success: false, message: "Yêu cầu khác trang bị từ chối." }, { status: 403 });
    }
  }

  const ai = route.startsWith("ai/");
  const base = process.env.DOCKER_BUILD
    ? ai ? "http://ai_service:8000" : "http://backend:8080"
    : ai ? "http://127.0.0.1:8000" : "http://127.0.0.1:8080";
  const url = new URL(`/api/v1/${route}${request.nextUrl.search}`, base);
  const headers = new Headers();
  for (const name of ["content-type", "accept", "range"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  if (access) headers.set("authorization", `Bearer ${access}`);

  let body: string | undefined;
  if (mutation) body = await request.text();
  if (route === "auth/refresh") {
    const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
    if (!refresh) return NextResponse.json({ success: false, message: "Phiên đăng nhập đã hết hạn." }, { status: 401 });
    body = JSON.stringify({ refreshToken: refresh });
    headers.set("content-type", "application/json");
  }

  let upstream: Response;
  try {
    upstream = await fetch(url, { method, headers, body, cache: "no-store", redirect: "manual" });
  } catch {
    return NextResponse.json({ success: false, message: "Backend hiện không kết nối được." }, { status: 503 });
  }

  const responseHeaders = new Headers();
  for (const name of ["content-type", "cache-control", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set("cache-control", "no-store");

  if (["auth/login", "auth/register", "auth/refresh"].includes(route)) {
    const payload = await upstream.json().catch(() => ({}));
    if (upstream.ok && payload?.success && payload?.data?.accessToken && payload?.data?.refreshToken) {
      const accessToken = payload.data.accessToken;
      const refreshToken = payload.data.refreshToken;
      delete payload.data.accessToken;
      delete payload.data.refreshToken;
      const result = NextResponse.json(payload, { status: upstream.status });
      result.headers.set("cache-control", "no-store");
      result.cookies.set(ACCESS_COOKIE, accessToken, {
        httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
        path: "/", maxAge: ACCESS_SECONDS,
      });
      result.cookies.set(REFRESH_COOKIE, refreshToken, {
        httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
        path: "/api/v1/auth/refresh", maxAge: REFRESH_SECONDS,
      });
      return result;
    }
    const result = NextResponse.json(payload, { status: upstream.status });
    result.headers.set("cache-control", "no-store");
    if (route === "auth/refresh") {
      result.cookies.delete(ACCESS_COOKIE);
      result.cookies.delete(REFRESH_COOKIE);
    }
    return result;
  }

  if (route === "auth/logout") {
    const result = NextResponse.json({ success: true, message: "Đã đăng xuất." });
    result.cookies.delete(ACCESS_COOKIE);
    result.cookies.delete(REFRESH_COOKIE);
    return result;
  }

  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
