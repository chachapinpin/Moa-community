"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { ArrowLeft, ShieldCheck, ShieldAlert, CheckCircle2, XCircle } from "lucide-react";

export default function MoaAdminPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentEmail, setCurrentEmail] = useState<string>("");
  const [profiles, setProfiles] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  async function verifyAdminAndLoad() {
    setCheckingAuth(true);
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user ?? null;
    const email = (user?.email || "").trim().toLowerCase();
    setCurrentEmail(email);

    if (!user || !email) {
      setIsAdmin(false);
      setCheckingAuth(false);
      return;
    }

    const { data: adminRow } = await supabase
      .from("admins")
      .select("email")
      .ilike("email", email)
      .maybeSingle();

    const allowed = !!adminRow || email === "chachaping1021@gmail.com";
    setIsAdmin(allowed);
    setCheckingAuth(false);

    if (allowed) {
      await loadAdminLists();
    }
  }

  async function loadAdminLists() {
    setLoadingData(true);
    const [{ data: profList }, { data: reqList }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("adult_requests").select("*").order("created_at", { ascending: false })
    ]);
    setProfiles(profList || []);
    setRequests(reqList || []);
    setLoadingData(false);
  }

  useEffect(() => {
    verifyAdminAndLoad();
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      verifyAdminAndLoad();
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleToggleVerify(prof: any) {
    const nextVal = !prof.is_adult_verified;
    const { error } = await supabase
      .from("profiles")
      .update({ is_adult_verified: nextVal })
      .eq("id", prof.id);
    if (error) {
      alert("상태 변경 실패: " + error.message);
      return;
    }
    await loadAdminLists();
  }

  async function handleRequestDecision(reqItem: any, status: "approved" | "rejected") {
    const { error: reqErr } = await supabase
      .from("adult_requests")
      .update({ status })
      .eq("id", reqItem.id);
    if (reqErr) {
      alert("신청 처리 실패: " + reqErr.message);
      return;
    }
    if (status === "approved" && reqItem.user_id) {
      await supabase
        .from("profiles")
        .update({ is_adult_verified: true })
        .eq("id", reqItem.user_id);
    }
    await loadAdminLists();
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6 text-sm font-semibold text-[#5D695D]">
        관리자 권한을 확인하는 중입니다...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EBCEAE] bg-white text-[#E48C35]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#2C332C]">관리자만 접근할 수 있는 페이지입니다.</p>
          {currentEmail && (
            <p className="text-xs text-[#5D695D]">현재 로그인 계정: {currentEmail}</p>
          )}
        </div>
        <Link
          href="/"
          className="rounded-full bg-[#E48C35] px-5 py-2 text-xs font-bold text-white hover:opacity-95"
        >
          모아 홈으로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C332C]">
      <header className="sticky top-0 z-20 border-b border-[#EBCEAE] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-[#5D695D] hover:bg-[#EBCEAE]/30"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>모아 홈으로</span>
            </Link>
            <h1 className="text-base font-extrabold">모아 회원관리 및 성인인증 승인</h1>
          </div>
          <span className="text-xs font-semibold text-[#5D695D]">{currentEmail}</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <section className="space-y-3 rounded-2xl border border-[#EBCEAE] bg-white p-5">
          <h2 className="text-sm font-extrabold">19+ 성인인증 신청 내역 ({requests.length})</h2>
          {loadingData ? (
            <p className="py-6 text-center text-xs text-[#5D695D]">불러오는 중...</p>
          ) : requests.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5D695D]">접수된 성인인증 신청이 없습니다.</p>
          ) : (
            <div className="divide-y divide-[#EBCEAE]/60">
              {requests.map(r => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#2C332C]">
                      {r.user_nickname || "회원"} ({r.user_email || "이메일 없음"})
                    </div>
                    <div className="text-[#5D695D]">
                      출생연도: {r.birth_year || "-"} · 상태: <strong>{r.status}</strong>
                    </div>
                    {r.proof_image_url && (
                      <img
                        src={r.proof_image_url}
                        alt="인증 증빙"
                        className="mt-2 max-h-40 rounded-xl border border-[#EBCEAE] object-contain"
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRequestDecision(r, "approved")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#5D695D] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>승인</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDecision(r, "rejected")}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>반려</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-[#EBCEAE] bg-white p-5">
          <h2 className="text-sm font-extrabold">전체 회원 목록 ({profiles.length})</h2>
          {loadingData ? (
            <p className="py-6 text-center text-xs text-[#5D695D]">불러오는 중...</p>
          ) : profiles.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5D695D]">등록된 회원이 없습니다.</p>
          ) : (
            <div className="divide-y divide-[#EBCEAE]/60">
              {profiles.map(p => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="text-xs">
                    <span className="font-bold text-[#2C332C]">{p.nickname || "회원"}</span>{" "}
                    <span className="text-[#5D695D]">
                      ({p.email || "-"} · {p.birth_year ? `${p.birth_year}년생` : "출생연도 미입력"})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleVerify(p)}
                    className={
                      "inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition " +
                      (p.is_adult_verified
                        ? "bg-[#5D695D] text-white"
                        : "border border-[#E0AF70] bg-[#FAF8F5] text-[#E48C35]")
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{p.is_adult_verified ? "19+ 인증됨 (해제)" : "수동 승인하기"}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
