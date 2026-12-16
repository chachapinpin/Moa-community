"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Flame,
  LayoutGrid,
  List,
  Lock,
  MessageSquare,
  PenSquare,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
} from "lucide-react";

const ADMIN_EMAIL = "chachaping1021@gmail.com";

const CATS = [
  { id: "all", name: "전체", subs: [] },
  {
    id: "notice",
    name: "공지",
    subs: [
      { id: "notice-general", name: "일반 공지" },
      { id: "notice-adult", name: "19+ 성인인증 신청" },
    ],
  },
  {
    id: "gmm",
    name: "GMM",
    subs: [
      { id: "gmm-bl", name: "BL" },
      { id: "gmm-gl", name: "GL" },
      { id: "gmm-etc", name: "기타" },
    ],
  },
  {
    id: "dmd",
    name: "DMD",
    subs: [
      { id: "dmd-bl", name: "BL" },
      { id: "dmd-gl", name: "GL" },
      { id: "dmd-etc", name: "기타" },
    ],
  },
  {
    id: "etc",
    name: "ETC",
    subs: [
      { id: "etc-bl", name: "BL" },
      { id: "etc-gl", name: "GL" },
      { id: "etc-etc", name: "기타" },
    ],
  },
];

const TAGS = ["전체", "떡밥/정보", "짤털이", "팬아트", "후기", "잡담"];

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [bannerUrl, setBannerUrl] = useState("/moa%20logo.png");
  const [logoUrl, setLogoUrl] = useState("/moa%20logo.png");
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [nickname, setNickname] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [main, setMain] = useState("all");
  const [sub, setSub] = useState("all");
  const [tag, setTag] = useState("전체");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"list" | "card">("list");

  const [signUp, setSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [nick, setNick] = useState("");
  const [birth, setBirth] = useState("1998");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [adultModal, setAdultModal] = useState(false);
  const [proof, setProof] = useState("");
  const [hasPendingReq, setHasPendingReq] = useState(false);
  const [previewAdultForm, setPreviewAdultForm] = useState(false);

  const [writeModal, setWriteModal] = useState(false);
  const [wCat, setWCat] = useState("dmd-bl");
  const [wTag, setWTag] = useState("잡담");
  const [wTitle, setWTitle] = useState("");
  const [wBody, setWBody] = useState("");
  const [wImg, setWImg] = useState("");
  const [wUrl, setWUrl] = useState("");
  const [wAdult, setWAdult] = useState(false);

  const [active, setActive] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [cText, setCText] = useState("");

  async function loadPosts() {
    const { data } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });
    setPosts(data || []);
  }

  async function loadSiteSettings() {
    const { data } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (data?.main_banner_url) setBannerUrl(data.main_banner_url);
    if (data?.logo_url) setLogoUrl(data.logo_url);
  }

  async function syncAuthUser(currentUser: any) {
    if (!currentUser) {
      setUser(null);
      setProfile(null);
      setNickname("");
      setIsAdmin(false);
      setHasPendingReq(false);
      return;
    }

    setUser(currentUser);
    const em = (currentUser.email || "").toLowerCase();

    const { data: pById } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    let resolvedProfile = pById;
    if (!resolvedProfile && em) {
      const { data: pByEmail } = await supabase
        .from("profiles")
        .select("*")
        .eq("email", em)
        .maybeSingle();
      resolvedProfile = pByEmail;
    }

    setProfile(resolvedProfile || null);
    const resolvedNick =
      resolvedProfile?.nickname ||
      currentUser.user_metadata?.nickname ||
      (em ? em.split("@")[0] : "회원");
    setNickname(resolvedNick);

    if (em === ADMIN_EMAIL) {
      setIsAdmin(true);
    } else {
      const { data: adm } = await supabase
        .from("admins")
        .select("email")
        .eq("email", em)
        .maybeSingle();
      setIsAdmin(!!adm || !!resolvedProfile?.is_admin);
    }

    const { data: reqs } = await supabase
      .from("adult_requests")
      .select("id")
      .eq("user_id", currentUser.id)
      .eq("status", "pending");
    setHasPendingReq(!!reqs && reqs.length > 0);
  }

  useEffect(() => {
    loadPosts();
    loadSiteSettings();

    supabase.auth.getUser().then(({ data }) => {
      syncAuthUser(data.user);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        syncAuthUser(session?.user || null);
      }
    );

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  const canAdult = useMemo(() => {
    return isAdmin || !!profile?.is_adult_verified;
  }, [isAdmin, profile]);

  const activeCat = CATS.find((c) => c.id === main) || CATS[0];
  const isDefaultHome = main === "all" && sub === "all";

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (main !== "all") {
        if (sub !== "all") {
          if (p.category !== sub) return false;
        } else if (!String(p.category || "").startsWith(main)) {
          return false;
        }
      }
      if (tag !== "전체" && p.prefix_tag !== tag) return false;
      if (q.trim()) {
        const kw = q.toLowerCase();
        const hit =
          String(p.title || "").toLowerCase().includes(kw) ||
          String(p.content || "").toLowerCase().includes(kw);
        if (!hit) return false;
      }
      return true;
    });
  }, [posts, main, sub, tag, q]);

  const topPosts = useMemo(() => {
    return [...posts]
      .sort((a, b) => (b.like_count || 0) - (a.like_count || 0))
      .slice(0, 5);
  }, [posts]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      if (signUp) {
        if (!nick.trim()) {
          setAuthError("닉네임을 입력해 주세요.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: pw,
          options: { data: { nickname: nick.trim(), birth_year: Number(birth) } },
        });
        if (error) {
          setAuthError(error.message);
          return;
        }
        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            email: email.trim().toLowerCase(),
            nickname: nick.trim(),
            birth_year: Number(birth),
            is_adult_verified: email.trim().toLowerCase() === ADMIN_EMAIL,
          });
          await syncAuthUser(data.user);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: pw,
        });
        if (error) {
          setAuthError("이메일 또는 비밀번호를 확인해 주세요.");
          return;
        }
        if (data.user) await syncAuthUser(data.user);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function submitPost(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const imgs = wImg
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const { error } = await supabase.from("posts").insert({
      user_id: user.id,
      author_nickname: nickname || "회원",
      category: wCat,
      prefix_tag: wTag,
      title: wTitle.trim(),
      content: wBody.trim(),
      image_urls: imgs,
      external_url: wUrl.trim() || null,
      is_adult: wAdult,
    });
    if (error) {
      alert("글 등록 실패: " + error.message);
      return;
    }
    setWTitle("");
    setWBody("");
    setWImg("");
    setWUrl("");
    setWAdult(false);
    setWriteModal(false);
    loadPosts();
  }

  async function submitAdultRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      alert("로그인 후 신청해 주세요.");
      return;
    }
    const { error } = await supabase.from("adult_requests").insert({
      user_id: user.id,
      user_email: user.email,
      user_nickname: nickname,
      proof_note: proof.trim(),
      status: "pending",
    });
    if (error) {
      alert("신청 실패: " + error.message);
      return;
    }
    setHasPendingReq(true);
    setProof("");
    setAdultModal(false);
    alert("성인인증 신청이 접수되었습니다.");
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C332C]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-6 lg:grid-cols-12">
        {/* 좌측 사이드바 */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4 shadow-[0_2px_12px_rgba(228,140,53,0.06)]">
            <button
              type="button"
              onClick={() => {
                setMain("all");
                setSub("all");
                setTag("전체");
              }}
              className="mb-4 flex w-full items-center gap-3 text-left"
            >
              <img
                src={logoUrl}
                alt="moa logo"
                className="h-10 w-10 rounded-xl border border-[#EBCEAE] object-cover"
              />
              <div>
                <div className="text-lg font-extrabold tracking-tight text-[#2C332C]">
                  모아 MOA
                </div>
                <div className="text-[11px] font-medium text-[#7A847A]">
                  취향 아카이브 커뮤니티
                </div>
              </div>
            </button>

            {user ? (
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-[#EBCEAE]/60 bg-[#FAF8F5] px-3 py-2">
                  <span className="font-extrabold text-[#2C332C]">
                    {nickname}
                  </span>
                  <button
                    type="button"
                    onClick={() => supabase.auth.signOut()}
                    className="text-xs font-medium text-[#7A847A] hover:text-[#2C332C]"
                  >
                    로그아웃
                  </button>
                </div>

                {canAdult ? (
                  <div className="flex items-center gap-1.5 rounded-xl bg-[#EEF5EE] px-3 py-2 text-xs font-bold text-[#3D6B43]">
                    <ShieldCheck className="h-4 w-4" /> 19+ 성인인증 완료
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAdultModal(true)}
                    className="flex w-full items-center justify-center gap-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] py-2 text-xs font-bold text-[#2C332C] hover:border-[#E48C35]"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#E48C35]" />
                    {hasPendingReq ? "성인인증 심사중" : "19+ 성인인증 신청"}
                  </button>
                )}

                {isAdmin && (
                  <Link
                    href="/admin"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E48C35]/40 bg-[#FAF8F5] py-2 text-xs font-bold text-[#E48C35] hover:bg-[#EBCEAE]/25"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> 회원관리 · 배너설정
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => setWriteModal(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E48C35] py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#d47d27]"
                >
                  <PenSquare className="h-4 w-4" /> 글쓰기
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-2 text-sm">
                <div className="mb-1 flex gap-1 rounded-xl bg-[#FAF8F5] p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setSignUp(false);
                      setAuthError("");
                    }}
                    className={`flex-1 rounded-lg py-1.5 ${
                      !signUp
                        ? "bg-white text-[#E48C35] shadow-xs"
                        : "text-[#7A847A]"
                    }`}
                  >
                    로그인
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSignUp(true);
                      setAuthError("");
                    }}
                    className={`flex-1 rounded-lg py-1.5 ${
                      signUp
                        ? "bg-white text-[#E48C35] shadow-xs"
                        : "text-[#7A847A]"
                    }`}
                  >
                    회원가입
                  </button>
                </div>

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일"
                  className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs outline-none focus:border-[#E48C35]"
                />
                <input
                  type="password"
                  required
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder="비밀번호"
                  className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs outline-none focus:border-[#E48C35]"
                />

                {signUp && (
                  <>
                    <input
                      value={nick}
                      onChange={(e) => setNick(e.target.value)}
                      placeholder="닉네임"
                      className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs outline-none focus:border-[#E48C35]"
                    />
                    <p className="text-[11px] text-[#7A847A]">
                      ※ 가입 후 닉네임 변경이 불가합니다.
                    </p>
                    <input
                      type="number"
                      value={birth}
                      onChange={(e) => setBirth(e.target.value)}
                      placeholder="출생연도 (예: 1998)"
                      className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs outline-none focus:border-[#E48C35]"
                    />
                  </>
                )}

                {authError && (
                  <p className="text-xs font-bold text-red-500">{authError}</p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full rounded-xl bg-[#E48C35] py-2 text-xs font-extrabold text-white"
                >
                  {authLoading
                    ? "처리 중..."
                    : signUp
                    ? "회원가입 완료"
                    : "로그인"}
                </button>
              </form>
            )}
          </div>

          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4 text-xs shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
            <div className="mb-2 font-extrabold text-[#2C332C]">이용 안내</div>
            <ul className="space-y-1.5 text-[#7A847A]">
              <li>• 상단 탭에서 카테고리별 글을 볼 수 있어요.</li>
              <li>• 19+ 열람은 인증 승인 후 이용 가능합니다.</li>
            </ul>
          </div>
        </aside>

        {/* 중앙 메인 컬럼 */}
        <main className="space-y-4 lg:col-span-6">
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#EBCEAE] bg-white p-2 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
            {CATS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setMain(c.id);
                  setSub(c.subs[0]?.id || "all");
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                  main === c.id
                    ? "bg-[#E48C35] text-white shadow-xs"
                    : "text-[#2C332C] hover:bg-[#FAF8F5]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {activeCat.subs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-1">
              {activeCat.subs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSub(s.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${
                    sub === s.id
                      ? "border-[#E48C35] bg-[#EBCEAE]/30 text-[#E48C35]"
                      : "border-[#EBCEAE] bg-white text-[#7A847A]"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {isDefaultHome ? (
            <div className="space-y-4">
              <section className="overflow-hidden rounded-2xl border border-[#EBCEAE] bg-white shadow-[0_4px_20px_rgba(228,140,53,0.08)]">
                <div className="aspect-[4/3] max-h-[480px] w-full bg-[#FAF8F5]">
                  <img
                    src={bannerUrl}
                    alt="메인 배너 이미지"
                    className="h-full w-full object-cover"
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-[#EBCEAE] bg-white p-4 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#2C332C]">
                    최신 게시글
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setMain("dmd");
                      setSub("all");
                    }}
                    className="text-xs font-bold text-[#E48C35] hover:underline"
                  >
                    전체 글 보기 →
                  </button>
                </div>

                {posts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#7A847A]">
                    아직 등록된 글이 없어요. 첫 번째 이야기를 남겨보세요!
                  </p>
                ) : (
                  <div className="divide-y divide-[#EBCEAE]/50">
                    {posts.slice(0, 5).map((p) => {
                      const locked = p.is_adult && !canAdult;
                      return (
                        <div
                          key={p.id}
                          onClick={async () => {
                            if (locked) {
                              alert("19세 성인인증 회원만 열람 가능합니다.");
                              return;
                            }
                            setActive(p);
                            const { data } = await supabase
                              .from("comments")
                              .select("*")
                              .eq("post_id", p.id)
                              .order("created_at");
                            setComments(data || []);
                          }}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-[#FAF8F5]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 rounded-md border border-[#EBCEAE] bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-bold text-[#E48C35]">
                              {p.prefix_tag || "잡담"}
                            </span>
                            <span className="truncate text-sm font-bold text-[#2C332C]">
                              {locked
                                ? "19세 성인인증 회원만 열람 가능합니다."
                                : p.title}
                            </span>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-[#E48C35]">
                            ♥ {p.like_count || 0}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : sub === "notice-adult" ? (
            <div className="space-y-3 rounded-2xl border border-[#EBCEAE] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  19+ 성인인증 신청 안내
                </h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPreviewAdultForm((v) => !v)}
                    className="rounded-lg border border-[#EBCEAE] px-2.5 py-1 text-xs font-bold text-[#E48C35]"
                  >
                    {previewAdultForm ? "관리자 안내 보기" : "신청 폼 미리보기"}
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[#7A847A]">
                성인 전용 게시물 열람을 위해 출생연도 확인 후 관리자가 수동으로
                승인합니다.
              </p>
              {(!isAdmin || previewAdultForm) && (
                <form onSubmit={submitAdultRequest} className="space-y-2.5 pt-2">
                  <textarea
                    required
                    rows={3}
                    value={proof}
                    onChange={(e) => setProof(e.target.value)}
                    placeholder="출생연도 및 성인인증 확인 메모를 남겨주세요."
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-3 text-xs outline-none focus:border-[#E48C35]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#E48C35] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    성인인증 신청하기
                  </button>
                </form>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {TAGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        tag === t
                          ? "bg-[#2C332C] text-white"
                          : "border border-[#EBCEAE] bg-white text-[#7A847A]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1 rounded-lg border border-[#EBCEAE] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setMode("list")}
                    className={`rounded p-1 ${
                      mode === "list" ? "bg-[#EBCEAE]/40 text-[#E48C35]" : ""
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("card")}
                    className={`rounded p-1 ${
                      mode === "card" ? "bg-[#EBCEAE]/40 text-[#E48C35]" : ""
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-[#EBCEAE] bg-white py-12 text-center text-sm text-[#7A847A]">
                  조건에 맞는 게시글이 없습니다.
                </div>
              ) : (
                <div
                  className={
                    mode === "card"
                      ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
                      : "space-y-2.5"
                  }
                >
                  {filtered.map((p) => {
                    const locked = p.is_adult && !canAdult;
                    return (
                      <article
                        key={p.id}
                        onClick={async () => {
                          if (locked) {
                            alert("19세 성인인증 회원만 열람 가능합니다.");
                            return;
                          }
                          setActive(p);
                          const { data } = await supabase
                            .from("comments")
                            .select("*")
                            .eq("post_id", p.id)
                            .order("created_at");
                          setComments(data || []);
                        }}
                        className="cursor-pointer rounded-2xl border border-[#EBCEAE] bg-white p-4 transition hover:border-[#E48C35]"
                      >
                        <div className="mb-1.5 flex items-center gap-2 text-xs">
                          <span className="rounded-md border border-[#EBCEAE] bg-[#FAF8F5] px-2 py-0.5 font-bold text-[#E48C35]">
                            {p.prefix_tag || "잡담"}
                          </span>
                          {p.is_adult && (
                            <span className="rounded-md bg-red-50 px-2 py-0.5 font-extrabold text-red-500">
                              19+
                            </span>
                          )}
                          <span className="text-[#7A847A]">
                            {p.author_nickname}
                          </span>
                        </div>
                        <h3 className="font-extrabold text-[#2C332C]">
                          {locked
                            ? "19세 성인인증 회원만 열람 가능합니다."
                            : p.title}
                        </h3>
                        {!locked && p.image_urls?.[0] && (
                          <img
                            src={p.image_urls[0]}
                            alt=""
                            className="mt-2.5 h-44 w-full rounded-xl object-cover"
                          />
                        )}
                        <div className="mt-2.5 flex items-center gap-3 text-xs font-bold text-[#7A847A]">
                          <span className="text-[#E48C35]">
                            ♥ {p.like_count || 0}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>

        {/* 우측 사이드바 (인기글 TOP 5 위 / 검색 아래) */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
            <h3 className="mb-3 flex items-center gap-1.5 text-base font-extrabold">
              <Flame className="h-4 w-4 text-[#E48C35]" /> 인기글 TOP 5
            </h3>
            {topPosts.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#7A847A]">
                추천을 받은 인기글이 여기에 표시됩니다.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topPosts.map((hp, i) => {
                  const locked = hp.is_adult && !canAdult;
                  const thumb = !locked ? hp.image_urls?.[0] : null;
                  return (
                    <div
                      key={hp.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0 flex-1 truncate">
                        <span className="mr-1.5 font-extrabold text-[#E48C35]">
                          {i + 1}.
                        </span>
                        {locked ? "19+ 게시글" : hp.title}
                      </div>
                      {thumb && (
                        <img
                          src={thumb}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-lg border border-[#EBCEAE] object-cover"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-3 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="게시글 제목·내용 검색"
              className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
            />
          </div>
        </aside>
      </div>

      {/* 글쓰기 모달 */}
      {writeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={submitPost}
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold">새 글 작성</h3>
              <button
                type="button"
                onClick={() => setWriteModal(false)}
                className="text-xs text-[#7A847A]"
              >
                닫기
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={wCat}
                onChange={(e) => setWCat(e.target.value)}
                className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs font-bold"
              >
                <option value="notice-general">공지 · 일반</option>
                <option value="gmm-bl">GMM · BL</option>
                <option value="gmm-gl">GMM · GL</option>
                <option value="gmm-etc">GMM · 기타</option>
                <option value="dmd-bl">DMD · BL</option>
                <option value="dmd-gl">DMD · GL</option>
                <option value="dmd-etc">DMD · 기타</option>
                <option value="etc-bl">ETC · BL</option>
                <option value="etc-gl">ETC · GL</option>
                <option value="etc-etc">ETC · 기타</option>
              </select>
              <select
                value={wTag}
                onChange={(e) => setWTag(e.target.value)}
                className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-xs font-bold"
              >
                {TAGS.filter((t) => t !== "전체").map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              placeholder="제목"
              className="w-full rounded-xl border border-[#EBCEAE] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={5}
              value={wBody}
              onChange={(e) => setWBody(e.target.value)}
              placeholder="내용을 입력하세요"
              className="w-full rounded-xl border border-[#EBCEAE] p-3 text-sm"
            />
            <textarea
              rows={2}
              value={wImg}
              onChange={(e) => setWImg(e.target.value)}
              placeholder="이미지 URL (여러 개는 줄바꿈으로 구분)"
              className="w-full rounded-xl border border-[#EBCEAE] p-2.5 text-xs"
            />
            <input
              value={wUrl}
              onChange={(e) => setWUrl(e.target.value)}
              placeholder="외부 링크 URL (선택)"
              className="w-full rounded-xl border border-[#EBCEAE] px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={wAdult}
                onChange={(e) => setWAdult(e.target.checked)}
              />
              19+ 성인 전용 게시물로 설정
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-extrabold text-white"
            >
              등록하기
            </button>
          </form>
        </div>
      )}

      {/* 게시글 상세 모달 */}
      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded-md border border-[#EBCEAE] bg-[#FAF8F5] px-2 py-0.5 text-xs font-bold text-[#E48C35]">
                {active.prefix_tag}
              </span>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="text-xs font-bold text-[#7A847A]"
              >
                닫기
              </button>
            </div>
            <h2 className="text-lg font-extrabold">{active.title}</h2>
            <div className="mt-1 text-xs text-[#7A847A]">
              작성자: {active.author_nickname}
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">
              {active.content}
            </p>
            {Array.isArray(active.image_urls) &&
              active.image_urls.map((src: string, idx: number) => (
                <img
                  key={idx}
                  src={src}
                  alt=""
                  className="mt-3 w-full rounded-xl object-cover"
                />
              ))}

            <div className="mt-5 flex items-center gap-2 border-t border-[#EBCEAE] pt-4">
              <button
                type="button"
                onClick={async () => {
                  const next = (active.like_count || 0) + 1;
                  await supabase
                    .from("posts")
                    .update({ like_count: next })
                    .eq("id", active.id);
                  setActive({ ...active, like_count: next });
                  loadPosts();
                }}
                className="flex items-center gap-1 rounded-xl border border-[#EBCEAE] px-3 py-1.5 text-xs font-extrabold text-[#E48C35]"
              >
                <ThumbsUp className="h-3.5 w-3.5" /> 추천 ({active.like_count || 0})
              </button>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#EBCEAE] pt-4">
              <div className="flex items-center gap-1 text-xs font-extrabold">
                <MessageSquare className="h-3.5 w-3.5" /> 댓글 {comments.length}
              </div>
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-[#FAF8F5] p-2.5 text-xs"
                >
                  <div className="font-bold">{c.author_nickname}</div>
                  <div className="mt-0.5">{c.content}</div>
                </div>
              ))}
              {user && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!cText.trim()) return;
                    await supabase.from("comments").insert({
                      post_id: active.id,
                      user_id: user.id,
                      author_nickname: nickname,
                      content: cText.trim(),
                    });
                    setCText("");
                    const { data } = await supabase
                      .from("comments")
                      .select("*")
                      .eq("post_id", active.id)
                      .order("created_at");
                    setComments(data || []);
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    value={cText}
                    onChange={(e) => setCText(e.target.value)}
                    placeholder="댓글을 입력하세요"
                    className="flex-1 rounded-xl border border-[#EBCEAE] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#E48C35] px-3 py-2 text-xs font-extrabold text-white"
                  >
                    등록
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 성인인증 모달 */}
      {adultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={submitAdultRequest}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold">19+ 성인인증 신청</h3>
              <button
                type="button"
                onClick={() => setAdultModal(false)}
                className="text-xs text-[#7A847A]"
              >
                닫기
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={proof}
              onChange={(e) => setProof(e.target.value)}
              placeholder="출생연도 및 확인 메모를 입력해 주세요."
              className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-3 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#E48C35] py-2.5 text-xs font-extrabold text-white"
            >
              신청 접수하기
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
