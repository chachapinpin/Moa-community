"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { Flame, PenSquare, LogOut, X } from "lucide-react";

const MAIN_TABS = [
  { id: "all", label: "전체" },
  { id: "notice", label: "공지" },
  { id: "dmd", label: "DMD" },
  { id: "gmm", label: "GMM" },
  { id: "etc", label: "ETC" },
];

const CATS = [
  {
    id: "notice",
    name: "공지게시판",
    subs: [
      { id: "notice-main", name: "공지" },
      { id: "notice-adult", name: "성인인증" },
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

  async function syncUserState(currentUser: any) {
    if (!currentUser) {
      setUser(null);
      setProfile(null);
      setNickname("");
      setIsAdmin(false);
      return;
    }
    setUser(currentUser);
    const { data: pById } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();
    const { data: pByEmail } =
      !pById && currentUser.email
        ? await supabase
            .from("profiles")
            .select("*")
            .eq("email", currentUser.email)
            .maybeSingle()
        : { data: null };
    const activeProfile = pById || pByEmail || null;
    setProfile(activeProfile);

    const resolvedNick =
      (activeProfile?.nickname && String(activeProfile.nickname).trim()) ||
      (currentUser.user_metadata?.nickname &&
        String(currentUser.user_metadata.nickname).trim()) ||
      (currentUser.email ? currentUser.email.split("@")[0] : "");
    setNickname(resolvedNick);

    const em = (currentUser.email || "").toLowerCase();
    const { data: adminRow } = await supabase
      .from("admins")
      .select("email")
      .eq("email", em)
      .maybeSingle();
    setIsAdmin(!!adminRow || em === "chachaping1021@gmail.com");
  }

  useEffect(() => {
    loadPosts();
    loadSiteSettings();
    supabase.auth.getUser().then(({ data }) => syncUserState(data.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUserState(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      if (signUp) {
        const cleanNick = nick.trim();
        const { data, error } = await supabase.auth.signUp({
          email,
          password: pw,
          options: { data: { nickname: cleanNick } },
        });
        if (error) {
          setAuthError(error.message);
          return;
        }
        if (data.user) {
          const { error: profErr } = await supabase.from("profiles").upsert(
            {
              id: data.user.id,
              email,
              nickname: cleanNick || email.split("@")[0],
              birth_year: Number(birth) || null,
              is_adult_verified: false,
            },
            { onConflict: "id" }
          );
          if (profErr) {
            setAuthError(profErr.message);
            return;
          }
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: pw,
        });
        if (error) {
          setAuthError("아이디(이메일) 또는 비밀번호를 확인해 주세요.");
          return;
        }
      }
      location.reload();
    } finally {
      setAuthLoading(false);
    }
  }

  const canAdult = isAdmin || !!profile?.is_adult_verified;
  const isDefaultHome =
    main === "all" && sub === "all" && tag === "전체" && !q.trim();

  const list = posts
    .filter((p) =>
      main === "hot"
        ? p.like_count >= 10
        : sub !== "all"
        ? p.sub_category_id === sub
        : main !== "all"
        ? String(p.sub_category_id || "").startsWith(main + "-")
        : true
    )
    .filter((p) => tag === "전체" || p.prefix_tag === tag)
    .filter(
      (p) =>
        !q ||
        String(p.title || "").toLowerCase().includes(q.toLowerCase()) ||
        String(p.content || "").toLowerCase().includes(q.toLowerCase())
    );

  const topPosts = [...posts]
    .sort((a, b) => (b.like_count || 0) - (a.like_count || 0))
    .slice(0, 5);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C332C]">
      <header className="border-b border-[#EBCEAE] bg-white">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-center px-4">
          <button
            type="button"
            onClick={() => {
              setMain("all");
              setSub("all");
              setTag("전체");
              setQ("");
            }}
            className="flex items-center justify-center gap-3"
          >
            <img
              src={logoUrl}
              alt="moa logo"
              className="h-11 w-11 rounded-xl object-cover"
            />
            <span className="text-2xl font-extrabold tracking-tight">모아</span>
            <span className="text-sm font-bold text-[#E48C35]">MOA</span>
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        <aside className="space-y-3 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4">
            {!user ? (
              <div>
                <h2 className="mb-3 text-base font-extrabold text-[#2C332C]">
                  {signUp ? "회원가입" : "로그인"}
                </h2>
                <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                  {signUp && (
                    <>
                      <input
                        required
                        value={nick}
                        onChange={(e) => setNick(e.target.value)}
                        placeholder="닉네임"
                        className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                      />
                      <p className="text-xs text-[#7A847A]">
                        닉네임은 가입 후 수정할 수 없습니다.
                      </p>
                      <input
                        type="number"
                        required
                        value={birth}
                        onChange={(e) => setBirth(e.target.value)}
                        placeholder="출생연도 (예: 1998)"
                        className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                      />
                    </>
                  )}
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="아이디 (이메일)"
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="비밀번호"
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  />
                  {authError && (
                    <p className="text-xs font-semibold text-rose-600">
                      {authError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-bold text-white"
                  >
                    {authLoading
                      ? "처리 중..."
                      : signUp
                      ? "가입하기"
                      : "로그인"}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setSignUp(!signUp);
                  }}
                  className="mt-3 w-full text-center text-sm font-bold text-[#5D695D] hover:text-[#E48C35]"
                >
                  {signUp ? "로그인 화면으로" : "회원가입"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-base font-extrabold text-[#2C332C]">
                    {nickname}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await supabase.auth.signOut();
                      syncUserState(null);
                    }}
                    className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#5D695D]"
                  >
                    <LogOut className="h-4 w-4" />
                    로그아웃
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAdultModal(true)}
                    className="rounded-full border border-[#E0AF70] bg-[#EBCEAE]/30 px-3.5 py-1.5 text-sm font-bold text-[#E48C35]"
                  >
                    {canAdult ? "19+ 인증됨" : "19+ 인증"}
                  </button>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="rounded-full bg-[#5D695D] px-3.5 py-1.5 text-sm font-bold text-white"
                    >
                      회원관리
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>

          {user && (
            <button
              type="button"
              onClick={() => setWriteModal(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E48C35] px-4 py-3.5 text-base font-bold text-white shadow-xs transition hover:opacity-95"
            >
              <PenSquare className="h-5 w-5" />
              글쓰기
            </button>
          )}
        </aside>

        <main className="space-y-4 lg:col-span-6">
          <nav className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EBCEAE] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {MAIN_TABS.map((t) => {
                const activeTab = main === t.id && sub === "all";
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setMain(t.id);
                      setSub("all");
                    }}
                    className={
                      "rounded-xl px-4 py-1.5 text-base font-extrabold transition " +
                      (activeTab
                        ? "bg-[#E48C35] text-white"
                        : "text-[#5D695D] hover:bg-[#FAF8F5]")
                    }
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {main !== "all" && (
              <div className="flex flex-wrap gap-1">
                {CATS.find((c) => c.id === main)?.subs.map((sItem) => (
                  <button
                    key={sItem.id}
                    type="button"
                    onClick={() => setSub(sItem.id)}
                    className={
                      "rounded-lg px-2.5 py-1 text-sm font-bold " +
                      (sub === sItem.id
                        ? "bg-[#EBCEAE] text-[#2C332C]"
                        : "text-[#5D695D] hover:bg-[#FAF8F5]")
                    }
                  >
                    {sItem.name}
                  </button>
                ))}
              </div>
            )}
          </nav>

          {isDefaultHome ? (
            <section className="overflow-hidden rounded-2xl border border-[#EBCEAE] bg-white">
              <img
                src={bannerUrl}
                alt="메인 배너 이미지"
                className="h-[420px] w-full object-cover"
              />
            </section>
          ) : sub === "notice-adult" ? (
            <div className="space-y-4 rounded-2xl border border-[#EBCEAE] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBCEAE]/70 pb-3">
                <div>
                  <span className="text-xs font-bold tracking-wider text-[#E48C35]">
                    ADULT VERIFICATION
                  </span>
                  <h2 className="text-lg font-extrabold text-[#2C332C]">
                    19세 이상 성인인증 안내 및 신청
                  </h2>
                </div>
                {canAdult && (
                  <button
                    type="button"
                    onClick={() => setPreviewAdultForm((prev) => !prev)}
                    className="rounded-xl border border-[#E0AF70] bg-[#FAF8F5] px-3.5 py-1.5 text-sm font-bold text-[#5D695D]"
                  >
                    {previewAdultForm ? "인증 상태 화면 보기" : "신청 폼 미리보기"}
                  </button>
                )}
              </div>

              {!user ? (
                <p className="text-base font-semibold text-[#5D695D]">
                  왼쪽 로그인 창에서 먼저 로그인해 주세요.
                </p>
              ) : canAdult && !previewAdultForm ? (
                <div className="rounded-xl border border-[#5D695D]/30 bg-[#5D695D]/10 p-4 text-base font-semibold text-[#5D695D]">
                  ✓ 성인인증이 완료된 계정입니다.
                </div>
              ) : hasPendingReq && !previewAdultForm ? (
                <div className="rounded-xl border border-[#E0AF70] bg-[#F5B74E]/15 p-4 text-base font-semibold text-[#2C332C]">
                  현재 관리자 승인 대기 중인 신청 건이 있습니다.
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user || !proof) return;
                    const { error } = await supabase.from("adult_requests").insert({
                      user_id: user.id,
                      user_email: user.email,
                      user_nickname: nickname || "회원",
                      birth_year: profile?.birth_year || null,
                      proof_image_url: proof,
                      status: "pending",
                    });
                    if (error) {
                      alert("신청 중 오류가 발생했습니다: " + error.message);
                      return;
                    }
                    setHasPendingReq(true);
                    setPreviewAdultForm(false);
                    setProof("");
                    alert("성인인증 신청이 접수되었습니다!");
                  }}
                  className="space-y-3"
                >
                  <input
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const r = new FileReader();
                        r.onload = () => setProof(String(r.result));
                        r.readAsDataURL(f);
                      }
                    }}
                    className="block w-full text-sm text-[#5D695D]"
                  />
                  {proof && (
                    <img
                      src={proof}
                      alt="성인인증 증빙 미리보기"
                      className="max-h-48 w-full rounded-lg object-contain"
                    />
                  )}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-bold text-white"
                  >
                    성인인증 신청 제출
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-[#EBCEAE] bg-white px-4 py-3">
                <span className="text-lg font-extrabold">
                  게시글 ({list.length})
                </span>
                <div className="flex gap-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-1">
                  <button
                    type="button"
                    onClick={() => setMode("list")}
                    className={
                      "rounded-lg px-3 py-1 text-sm font-bold " +
                      (mode === "list"
                        ? "bg-[#E48C35] text-white"
                        : "text-[#5D695D]")
                    }
                  >
                    리스트
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("card")}
                    className={
                      "rounded-lg px-3 py-1 text-sm font-bold " +
                      (mode === "card"
                        ? "bg-[#E48C35] text-white"
                        : "text-[#5D695D]")
                    }
                  >
                    피드
                  </button>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto">
                {TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={
                      "shrink-0 rounded-full border px-3.5 py-1 text-sm font-bold " +
                      (tag === t
                        ? "border-[#E48C35] bg-[#E48C35] text-white"
                        : "border-[#EBCEAE] bg-white text-[#5D695D]")
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[#EBCEAE]/60 rounded-2xl border border-[#EBCEAE] bg-white">
                {list.length === 0 ? (
                  <p className="py-14 text-center text-base text-[#5D695D]">
                    첫 게시글을 남겨보세요!
                  </p>
                ) : (
                  list.map((p) => {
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
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-4 hover:bg-[#FAF8F5]"
                      >
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-lg font-bold">
                            {locked
                              ? "19세 성인인증 회원만 열람 가능합니다."
                              : p.title}
                          </h2>
                          {mode === "card" && !locked && (
                            <p className="mt-1 line-clamp-2 text-base text-[#5D695D]">
                              {p.content}
                            </p>
                          )}
                          <div className="mt-1.5 flex gap-3 text-sm text-[#AAA06D]">
                            <span>{p.author_nickname}</span>
                            <span className="font-bold text-[#E48C35]">
                              ♥ {p.like_count}
                            </span>
                          </div>
                        </div>
                        {!locked && p.image_urls?.[0] && (
                          <img
                            src={p.image_urls[0]}
                            alt=""
                            className="h-14 w-14 rounded-xl border border-[#EBCEAE] object-cover"
                          />
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </main>

        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-base font-extrabold">
              <Flame className="h-4 w-4 text-[#E48C35]" />
              인기글 TOP 5
            </h3>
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
          </div>

          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="검색"
              className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
        </aside>
      </div>

      {writeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#EBCEAE] bg-white p-6">
            <div className="mb-4 flex justify-between">
              <h2 className="text-lg font-extrabold">새 글 작성</h2>
              <button type="button" onClick={() => setWriteModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await supabase.from("posts").insert({
                  sub_category_id: wCat,
                  prefix_tag: wTag,
                  author_nickname: nickname || "무명의 모아",
                  title: wTitle,
                  content: wBody,
                  image_urls: wImg ? [wImg] : [],
                  embed_url: wUrl || null,
                  is_adult: wAdult,
                });
                setWriteModal(false);
                setWTitle("");
                setWBody("");
                setWImg("");
                setWUrl("");
                loadPosts();
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={wCat}
                  onChange={(e) => setWCat(e.target.value)}
                  className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-2 text-sm"
                >
                  {CATS.filter((m) => m.id !== "notice" || isAdmin).map((m) =>
                    m.subs.map((sItem) => (
                      <option key={sItem.id} value={sItem.id}>
                        {m.name} · {sItem.name}
                      </option>
                    ))
                  )}
                </select>
                <select
                  value={wTag}
                  onChange={(e) => setWTag(e.target.value)}
                  className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-2 text-sm"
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
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={4}
                value={wBody}
                onChange={(e) => setWBody(e.target.value)}
                placeholder="내용"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <input
                value={wImg}
                onChange={(e) => setWImg(e.target.value)}
                placeholder="사진 이미지 URL (선택)"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <input
                value={wUrl}
                onChange={(e) => setWUrl(e.target.value)}
                placeholder="유튜브/영상 링크 (선택)"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={wAdult}
                  onChange={(e) => setWAdult(e.target.checked)}
                  className="accent-[#E48C35]"
                />
                19세 미만 이용불가 게시글
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-bold text-white"
              >
                등록하기
              </button>
            </form>
          </div>
        </div>
      )}

      {active && (
        <div
          onClick={() => setActive(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-[#EBCEAE] bg-white p-6"
          >
            <div className="flex justify-between">
              <h2 className="text-lg font-extrabold">{active.title}</h2>
              <button type="button" onClick={() => setActive(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="whitespace-pre-line text-sm text-[#2C332C]">
              {active.content}
            </p>
            {active.image_urls?.map((u: string, i: number) => (
              <img
                key={i}
                src={u}
                alt=""
                className="w-full rounded-xl border border-[#EBCEAE]"
              />
            ))}
            <button
              type="button"
              onClick={async () => {
                await supabase
                  .from("posts")
                  .update({ like_count: active.like_count + 1 })
                  .eq("id", active.id);
                setActive({ ...active, like_count: active.like_count + 1 });
                loadPosts();
              }}
              className="rounded-full border border-[#E48C35] bg-[#F5B74E]/20 px-4 py-1.5 text-sm font-bold text-[#E48C35]"
            >
              ♥ 추천 {active.like_count}
            </button>
            <div className="space-y-2 border-t border-[#EBCEAE] pt-3">
              {comments.map((c, i) => (
                <div key={c.id} className="text-sm">
                  <strong className="text-[#E48C35]">
                    #{i + 1} {c.author_nickname}
                  </strong>{" "}
                  : {c.content}
                </div>
              ))}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data } = await supabase
                    .from("comments")
                    .insert({
                      post_id: active.id,
                      author_nickname: nickname || "무명의 모아",
                      content: cText,
                      is_post_author: false,
                    })
                    .select()
                    .single();
                  if (data) setComments([...comments, data]);
                  setCText("");
                }}
                className="flex gap-2 pt-2"
              >
                <input
                  required
                  value={cText}
                  onChange={(e) => setCText(e.target.value)}
                  placeholder="댓글 입력..."
                  className="flex-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#E48C35] px-3 py-1.5 text-sm font-bold text-white"
                >
                  등록
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
