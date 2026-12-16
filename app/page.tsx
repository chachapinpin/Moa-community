"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";
import { ArrowLeft, Check, Trash2, Upload, X } from "lucide-react";

type AdminTab = "site" | "adult" | "posts" | "members";

export default function AdminPage() {
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<AdminTab>("site");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string>("");

  // 사이트/이미지 설정
  const [siteTitle, setSiteTitle] = useState("모아 MOA");
  const [bannerUrl, setBannerUrl] = useState("/moa%20logo.png");
  const [logoUrl, setLogoUrl] = useState("/moa%20logo.png");
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // 데이터 목록
  const [adultRequests, setAdultRequests] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [postQuery, setPostQuery] = useState("");
  const [memberQuery, setMemberQuery] = useState("");

  async function checkAdmin(currentUser: any) {
    if (!currentUser) {
      setUser(null);
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    setUser(currentUser);
    const em = (currentUser.email || "").toLowerCase();
    const { data: adminRow } = await supabase
      .from("admins")
      .select("email")
      .eq("email", em)
      .maybeSingle();
    const allowed = !!adminRow || em === "chachaping1021@gmail.com";
    setIsAdmin(allowed);
    setLoading(false);
  }

  async function loadAllAdminData() {
    const [{ data: settings }, { data: reqs }, { data: postRows }, { data: profRows }] =
      await Promise.all([
        supabase.from("site_settings").select("*").eq("id", "default").maybeSingle(),
        supabase
          .from("adult_requests")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("posts").select("*").order("created_at", { ascending: false }),
        supabase.from("profiles").select("*").order("nickname", { ascending: true }),
      ]);

    if (settings) {
      if (settings.site_title) setSiteTitle(settings.site_title);
      if (settings.main_banner_url) setBannerUrl(settings.main_banner_url);
      if (settings.logo_url) setLogoUrl(settings.logo_url);
    }
    setAdultRequests(reqs || []);
    setPosts(postRows || []);
    setMembers(profRows || []);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      checkAdmin(data.user);
      if (data.user) {
        loadAllAdminData();
      }
    });
  }, []);

  async function uploadAsset(file: File, kind: "banner" | "logo") {
    if (kind === "banner") setUploadingBanner(true);
    else setUploadingLogo(true);

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${kind}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("site-assets")
        .upload(filePath, file, { upsert: true });

      if (upErr) {
        alert("이미지 업로드 실패: " + upErr.message);
        return;
      }

      const { data: pubData } = supabase.storage
        .from("site-assets")
        .getPublicUrl(filePath);

      if (pubData?.publicUrl) {
        if (kind === "banner") setBannerUrl(pubData.publicUrl);
        else setLogoUrl(pubData.publicUrl);
        alert(
          (kind === "banner" ? "메인 배너" : "상단 로고") +
            " 이미지가 업로드되었습니다. '설정 저장'을 눌러 반영하세요."
        );
      }
    } finally {
      if (kind === "banner") setUploadingBanner(false);
      else setUploadingLogo(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const { error } = await supabase.from("site_settings").upsert(
        {
          id: "default",
          site_title: siteTitle.trim() || "모아 MOA",
          main_banner_url: bannerUrl.trim() || "/moa%20logo.png",
          logo_url: logoUrl.trim() || "/moa%20logo.png",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
      if (error) {
        alert("설정 저장 실패: " + error.message);
        return;
      }
      alert("사이트 이미지 및 설정이 저장되었습니다!");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAdultDecision(reqItem: any, nextStatus: "approved" | "rejected") {
    setBusyId(reqItem.id);
    try {
      const { error: reqErr } = await supabase
        .from("adult_requests")
        .update({ status: nextStatus })
        .eq("id", reqItem.id);

      if (reqErr) {
        alert("상태 변경 실패: " + reqErr.message);
        return;
      }

      if (nextStatus === "approved") {
        if (reqItem.user_id) {
          await supabase
            .from("profiles")
            .update({ is_adult_verified: true })
            .eq("id", reqItem.user_id);
        } else if (reqItem.user_email) {
          await supabase
            .from("profiles")
            .update({ is_adult_verified: true })
            .eq("email", reqItem.user_email);
        }
      }

      await loadAllAdminData();
    } finally {
      setBusyId("");
    }
  }

  async function handleTogglePostAdult(postItem: any) {
    setBusyId(postItem.id);
    try {
      const { error } = await supabase
        .from("posts")
        .update({ is_adult: !postItem.is_adult })
        .eq("id", postItem.id);
      if (error) {
        alert("19+ 설정 변경 실패: " + error.message);
        return;
      }
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postItem.id ? { ...p, is_adult: !p.is_adult } : p
        )
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleDeletePost(postId: string) {
    if (!confirm("이 게시글을 삭제할까요?")) return;
    setBusyId(postId);
    try {
      const { error } = await supabase.from("posts").delete().eq("id", postId);
      if (error) {
        alert("게시글 삭제 실패: " + error.message);
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } finally {
      setBusyId("");
    }
  }

  async function handleToggleMemberAdult(memberItem: any) {
    setBusyId(memberItem.id);
    try {
      const nextVal = !memberItem.is_adult_verified;
      const { error } = await supabase
        .from("profiles")
        .update({ is_adult_verified: nextVal })
        .eq("id", memberItem.id);
      if (error) {
        alert("회원 성인인증 상태 변경 실패: " + error.message);
        return;
      }
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberItem.id ? { ...m, is_adult_verified: nextVal } : m
        )
      );
    } finally {
      setBusyId("");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] p-8 text-center text-base font-bold text-[#2C332C]">
        관리자 권한 확인 중...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] p-8 text-[#2C332C]">
        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#EBCEAE] bg-white p-6 text-center">
          <h1 className="text-xl font-extrabold">접근 권한이 없습니다</h1>
          <p className="text-sm text-[#5D695D]">
            관리자 계정으로 로그인한 뒤 다시 접속해 주세요.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E48C35] px-4 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            홈으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  const filteredPosts = posts.filter(
    (p) =>
      !postQuery.trim() ||
      String(p.title || "").toLowerCase().includes(postQuery.toLowerCase()) ||
      String(p.author_nickname || "")
        .toLowerCase()
        .includes(postQuery.toLowerCase())
  );

  const filteredMembers = members.filter(
    (m) =>
      !memberQuery.trim() ||
      String(m.nickname || "")
        .toLowerCase()
        .includes(memberQuery.toLowerCase()) ||
      String(m.email || "").toLowerCase().includes(memberQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C332C]">
      <header className="border-b border-[#EBCEAE] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-1.5 text-sm font-bold text-[#5D695D]"
            >
              <ArrowLeft className="h-4 w-4" />
              홈으로
            </Link>
            <h1 className="text-lg font-extrabold">모아 MOA 관리자</h1>
          </div>
          <span className="text-xs font-bold text-[#E48C35]">
            {user.email}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "site", label: "이미지·사이트 관리" },
            { id: "adult", label: `19+ 성인인증 (${adultRequests.length})` },
            { id: "posts", label: `게시글 관리 (${posts.length})` },
            { id: "members", label: `회원 관리 (${members.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={
                "rounded-xl px-4 py-2 text-sm font-extrabold transition " +
                (tab === t.id
                  ? "bg-[#E48C35] text-white"
                  : "border border-[#EBCEAE] bg-white text-[#5D695D]")
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "site" && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-5 rounded-2xl border border-[#EBCEAE] bg-white p-6"
          >
            <div>
              <h2 className="text-base font-extrabold">
                메인 배너 · 로고 이미지 교체
              </h2>
              <p className="text-xs text-[#5D695D]">
                GitHub 수정 없이 새 이미지를 올리고 저장하면 홈 화면에 반영됩니다.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold">
                사이트 타이틀
              </label>
              <input
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                className="w-full max-w-md rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">메인 배너 이미지</span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E48C35] px-3 py-1.5 text-xs font-bold text-white">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingBanner ? "업로드 중..." : "파일 선택"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadAsset(f, "banner");
                      }}
                    />
                  </label>
                </div>
                <input
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="이미지 URL"
                  className="w-full rounded-xl border border-[#EBCEAE] bg-white px-3 py-2 text-xs"
                />
                {bannerUrl && (
                  <img
                    src={bannerUrl}
                    alt="메인 배너 미리보기"
                    className="h-48 w-full rounded-xl border border-[#EBCEAE] bg-white object-cover"
                  />
                )}
              </div>

              <div className="space-y-3 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">상단 로고 이미지</span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E48C35] px-3 py-1.5 text-xs font-bold text-white">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? "업로드 중..." : "파일 선택"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadAsset(f, "logo");
                      }}
                    />
                  </label>
                </div>
                <input
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="로고 이미지 URL"
                  className="w-full rounded-xl border border-[#EBCEAE] bg-white px-3 py-2 text-xs"
                />
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="로고 미리보기"
                    className="h-24 w-24 rounded-xl border border-[#EBCEAE] bg-white object-cover"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-xl bg-[#E48C35] px-5 py-2.5 text-sm font-bold text-white"
            >
              {savingSettings ? "저장 중..." : "설정 저장"}
            </button>
          </form>
        )}

        {tab === "adult" && (
          <div className="space-y-3">
            {adultRequests.length === 0 ? (
              <div className="rounded-2xl border border-[#EBCEAE] bg-white p-8 text-center text-sm text-[#5D695D]">
                성인인증 신청 내역이 없습니다.
              </div>
            ) : (
              adultRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EBCEAE] bg-white p-4 md:flex-row md:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold">
                        {req.user_nickname || "회원"}
                      </span>
                      <span className="text-xs text-[#5D695D]">
                        ({req.user_email})
                      </span>
                      <span className="rounded-full bg-[#EBCEAE]/40 px-2.5 py-0.5 text-xs font-bold text-[#E48C35]">
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#5D695D]">
                      출생연도: {req.birth_year || "-"}
                    </p>
                    {req.proof_image_url && (
                      <img
                        src={req.proof_image_url}
                        alt="증빙 이미지"
                        className="mt-2 max-h-40 rounded-lg border border-[#EBCEAE] object-contain"
                      />
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAdultDecision(req, "approved")}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#5D695D] px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Check className="h-4 w-4" />
                      승인
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAdultDecision(req, "rejected")}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2 text-xs font-bold text-[#5D695D]"
                    >
                      <X className="h-4 w-4" />
                      반려
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "posts" && (
          <div className="space-y-3 rounded-2xl border border-[#EBCEAE] bg-white p-4">
            <input
              value={postQuery}
              onChange={(e) => setPostQuery(e.target.value)}
              placeholder="게시글 제목 또는 작성자 검색"
              className="w-full max-w-sm rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
            <div className="divide-y divide-[#EBCEAE]/60">
              {filteredPosts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{p.title}</p>
                    <p className="text-xs text-[#5D695D]">
                      {p.author_nickname} · ♥ {p.like_count || 0}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleTogglePostAdult(p)}
                      className={
                        "rounded-xl px-3 py-1.5 text-xs font-bold " +
                        (p.is_adult
                          ? "bg-[#E48C35] text-white"
                          : "border border-[#EBCEAE] bg-[#FAF8F5] text-[#5D695D]")
                      }
                    >
                      {p.is_adult ? "19+ 설정됨" : "일반글"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleDeletePost(p.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      삭제
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "members" && (
          <div className="space-y-3 rounded-2xl border border-[#EBCEAE] bg-white p-4">
            <input
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              placeholder="닉네임 또는 이메일 검색"
              className="w-full max-w-sm rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
            <div className="divide-y divide-[#EBCEAE]/60">
              {filteredMembers.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-bold">
                      {m.nickname || m.email}
                    </p>
                    <p className="text-xs text-[#5D695D]">
                      {m.email} · 출생연도 {m.birth_year || "-"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleToggleMemberAdult(m)}
                    className={
                      "rounded-xl px-3.5 py-1.5 text-xs font-bold " +
                      (m.is_adult_verified
                        ? "bg-[#5D695D] text-white"
                        : "border border-[#EBCEAE] bg-[#FAF8F5] text-[#5D695D]")
                    }
                  >
                    {m.is_adult_verified ? "19+ 인증됨" : "미인증"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
