"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import {
  Flame,
  Sparkles,
  Hash,
  X,
  PenSquare,
  LogOut,
  ChevronDown,
  ChevronRight
} from "lucide-react";

const CATS = [
  {
    id: "notice",
    name: "공지게시판",
    subs: [
      { id: "notice-main", name: "공지" },
      { id: "notice-adult", name: "성인인증" }
    ]
  },
  {
    id: "gmm",
    name: "GMM",
    subs: [
      { id: "gmm-bl", name: "BL" },
      { id: "gmm-gl", name: "GL" },
      { id: "gmm-etc", name: "기타" }
    ]
  },
  {
    id: "dmd",
    name: "DMD",
    subs: [
      { id: "dmd-bl", name: "BL" },
      { id: "dmd-gl", name: "GL" },
      { id: "dmd-etc", name: "기타" }
    ]
  },
  {
    id: "etc",
    name: "ETC",
    subs: [
      { id: "etc-bl", name: "BL" },
      { id: "etc-gl", name: "GL" },
      { id: "etc-etc", name: "기타" }
    ]
  }
];

const TAGS = ["전체", "떡밥/정보", "짤털이", "팬아트", "후기", "잡담"];

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [nickname, setNickname] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [main, setMain] = useState("all");
  const [sub, setSub] = useState("all");
  const [openCats, setOpenCats] = useState<Record<string, boolean>>({
    notice: false,
    gmm: false,
    dmd: false,
    etc: false
  });
  const [tag, setTag] = useState("전체");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"list" | "card">("list");

  const [authModal, setAuthModal] = useState(false);
  const [signUp, setSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [nick, setNick] = useState("");
  const [birth, setBirth] = useState("1998");
  const [authError, setAuthError] = useState("");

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
    supabase.auth.getUser().then(({ data }) => syncUserState(data.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUserState(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const canAdult = isAdmin || !!profile?.is_adult_verified;

  const list = posts
    .filter(p =>
      main === "hot"
        ? p.like_count >= 10
        : sub !== "all"
          ? p.sub_category_id === sub
          : main !== "all"
            ? String(p.sub_category_id || "").startsWith(main + "-")
            : true
    )
    .filter(p => tag === "전체" || p.prefix_tag === tag)
    .filter(
      p =>
        !q ||
        String(p.title || "").toLowerCase().includes(q.toLowerCase()) ||
        String(p.content || "").toLowerCase().includes(q.toLowerCase())
    );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C332C]">
      <header className="sticky top-0 z-30 border-b border-[#EBCEAE] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <button
            onClick={() => {
              setMain("all");
              setSub("all");
              setTag("전체");
            }}
            className="flex items-center gap-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E48C35] to-[#F5B74E] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-lg font-extrabold">모아</span>
            <span className="text-[11px] font-bold text-[#E48C35]">MOA</span>
          </button>

          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="검색..."
            className="hidden w-72 rounded-full border border-[#EBCEAE] bg-[#FAF8F5] px-4 py-1.5 text-sm md:block"
          />

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  onClick={() => setAdultModal(true)}
                  className="rounded-full border border-[#E0AF70] bg-[#EBCEAE]/30 px-3 py-1.5 text-xs font-bold text-[#E48C35]"
                >
                  {canAdult ? "19+ 인증됨" : "19+ 인증"}
                </button>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="rounded-full bg-[#5D695D] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    회원관리
                  </Link>
                )}
                <span className="text-xs font-bold text-[#2C332C]">{nickname}</span>
                <button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    syncUserState(null);
                  }}
                  className="p-2 text-[#5D695D]"
                  title="로그아웃"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setAuthError("");
                  setAuthModal(true);
                }}
                className="rounded-full border border-[#E0AF70] bg-white px-3.5 py-1.5 text-xs font-bold text-[#5D695D]"
              >
                로그인 / 가입
              </button>
            )}
            <button
              onClick={() => setWriteModal(true)}
              className="flex items-center gap-1 rounded-full bg-[#E48C35] px-4 py-2 text-xs font-bold text-white"
            >
              <PenSquare className="h-4 w-4" />글쓰기
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12">
        <aside className="space-y-3 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-3.5">
            <button
              onClick={() => {
                setMain("all");
                setSub("all");
              }}
              className={
                "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold " +
                (main === "all" ? "bg-[#F5B74E]/25 text-[#2C332C]" : "text-[#5D695D]")
              }
            >
              <Hash className="h-4 w-4 text-[#E48C35]" />실시간 전체
            </button>
            <button
              onClick={() => {
                setMain("hot");
                setSub("all");
              }}
              className={
                "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold " +
                (main === "hot" ? "bg-[#E48C35]/15 text-[#E48C35]" : "text-[#5D695D]")
              }
            >
              <Flame className="h-4 w-4 text-[#E48C35]" />인기글 (HOT)
            </button>
            <div className="my-2.5 border-t border-[#EBCEAE]/70" />
            {CATS.map(c => {
              const isOpen = !!openCats[c.id];
              return (
                <div key={c.id} className="mb-1.5">
                  <div className="flex items-center justify-between rounded-xl px-2 py-1.5 hover:bg-[#FAF8F5]">
                    <button
                      onClick={() => {
                        setMain(c.id);
                        setSub("all");
                        setOpenCats(prev => ({ ...prev, [c.id]: !prev[c.id] }));
                      }}
                      className={
                        "flex-1 text-left text-sm font-extrabold " +
                        (main === c.id ? "text-[#AAA06D]" : "text-[#2C332C]")
                      }
                    >
                      {c.name}
                    </button>
                    <button
                      onClick={() => setOpenCats(prev => ({ ...prev, [c.id]: !prev[c.id] }))}
                      className="rounded-lg p-1 text-[#AAA06D] hover:text-[#2C332C]"
                    >
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="ml-3 mt-0.5 space-y-0.5 border-l-2 border-[#EBCEAE] pl-2.5">
                      {c.subs.map(sItem => (
                        <button
                          key={sItem.id}
                          onClick={() => {
                            setMain(c.id);
                            setSub(sItem.id);
                          }}
                          className={
                            "block w-full rounded-lg px-2 py-1 text-left text-xs font-semibold transition " +
                            (sub === sItem.id
                              ? "bg-[#EBCEAE]/50 text-[#2C332C]"
                              : "text-[#5D695D] hover:bg-[#FAF8F5]")
                          }
                        >
                          {sItem.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        <main className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between rounded-2xl border border-[#EBCEAE] bg-white px-4 py-3">
            <h1 className="text-base font-extrabold">게시글 ({list.length})</h1>
            <div className="flex gap-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-1">
              <button
                onClick={() => setMode("list")}
                className={
                  "rounded-lg px-2.5 py-1 text-xs font-bold " +
                  (mode === "list" ? "bg-[#E48C35] text-white" : "text-[#5D695D]")
                }
              >
                리스트
              </button>
              <button
                onClick={() => setMode("card")}
                className={
                  "rounded-lg px-2.5 py-1 text-xs font-bold " +
                  (mode === "card" ? "bg-[#E48C35] text-white" : "text-[#5D695D]")
                }
              >
                피드
              </button>
            </div>
          </div>

          {sub === "notice-adult" && (
            <div className="space-y-4 rounded-2xl border border-[#EBCEAE] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBCEAE]/70 pb-3">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-[#E48C35]">ADULT VERIFICATION</span>
                  <h2 className="text-base font-extrabold text-[#2C332C]">19세 이상 성인인증 안내 및 신청</h2>
                </div>
                {canAdult && (
                  <button
                    type="button"
                    onClick={() => setPreviewAdultForm(prev => !prev)}
                    className="rounded-xl border border-[#E0AF70] bg-[#FAF8F5] px-3 py-1.5 text-xs font-bold text-[#5D695D] hover:bg-[#EBCEAE]/30"
                  >
                    {previewAdultForm ? "인증 상태 화면 보기" : "신청 폼 미리보기"}
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-[#EBCEAE]/80 bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#5D695D] space-y-1">
                <p className="font-bold text-[#2C332C]">제출 전 확인 사항</p>
                <p>• 만 19세 이상 성인 회원만 19+ 게시글 및 자료 열람 권한이 부여됩니다.</p>
                <p>• 신분증·증빙 이미지에서는 <strong>이름과 생년월일</strong>만 확인 가능하도록 남기고, 주민등록번호 뒷자리와 사진 등은 반드시 가려 주세요.</p>
                <p>• 제출된 인증 자료는 관리자 확인 후 승인 처리됩니다.</p>
              </div>

              {!user ? (
                <div className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-4 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-[#5D695D]">성인인증을 신청하려면 먼저 로그인해 주세요.</p>
                  <button
                    type="button"
                    onClick={() => { setAuthError(""); setAuthModal(true); }}
                    className="rounded-full bg-[#E48C35] px-4 py-2 text-xs font-bold text-white"
                  >
                    로그인 / 회원가입하기
                  </button>
                </div>
              ) : canAdult && !previewAdultForm ? (
                <div className="rounded-xl border border-[#5D695D]/30 bg-[#5D695D]/10 p-4 text-xs font-semibold text-[#5D695D]">
                  ✓ 성인인증이 완료된 계정입니다. 19+ 제한 게시글을 열람하실 수 있습니다.
                </div>
              ) : hasPendingReq && !previewAdultForm ? (
                <div className="rounded-xl border border-[#E0AF70] bg-[#F5B74E]/15 p-4 text-xs font-semibold text-[#2C332C]">
                  현재 관리자 승인 대기 중인 신청 건이 있습니다. 승인 완료 시 자동으로 19+ 열람이 가능해집니다.
                </div>
              ) : (
                <form
                  onSubmit={async e => {
                    e.preventDefault();
                    if (!user || !proof) return;
                    const { error } = await supabase.from("adult_requests").insert({
                      user_id: user.id,
                      user_email: user.email,
                      user_nickname: nickname || "회원",
                      birth_year: profile?.birth_year || null,
                      proof_image_url: proof,
                      status: "pending"
                    });
                    if (error) {
                      alert("신청 중 오류가 발생했습니다: " + error.message);
                      return;
                    }
                    setHasPendingReq(true);
                    setPreviewAdultForm(false);
                    setProof("");
                    alert("성인인증 신청이 접수되었습니다! 관리자 승인 후 반영됩니다.");
                  }}
                  className="space-y-3 rounded-xl border border-[#EBCEAE] bg-white p-4"
                >
                  {previewAdultForm && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                      미리보기 모드입니다. 일반 미인증 회원에게 보이는 신청 양식입니다.
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#2C332C]">인증 증빙 이미지 업로드</label>
                    <input
                      type="file"
                      accept="image/*"
                      required
                      onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const r = new FileReader();
                          r.onload = () => setProof(String(r.result));
                          r.readAsDataURL(f);
                        }
                      }}
                      className="block w-full text-xs text-[#5D695D]"
                    />
                  </div>
                  {proof && (
                    <div className="overflow-hidden rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-2">
                      <img src={proof} alt="성인인증 증빙 미리보기" className="max-h-48 w-full rounded-lg object-contain" />
                    </div>
                  )}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#E48C35] py-2.5 text-xs font-bold text-white hover:opacity-95"
                  >
                    성인인증 신청 제출
                  </button>
                </form>
              )}
            </div>
          )}

          {sub !== "notice-adult" && (
            <>
              <div className="flex gap-1.5 overflow-x-auto">
                {TAGS.map(t => (
                  <button
                    key={t}
                    onClick={() => setTag(t)}
                    className={
                      "shrink-0 rounded-full border px-3 py-1 text-xs font-semibold " +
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
                  <p className="py-16 text-center text-sm text-[#5D695D]">첫 게시글을 남겨보세요!</p>
                ) : (
                  list.map(p => {
                    const locked = p.is_adult && !canAdult;
                    return (
                      <article
                        key={p.id}
                        onClick={async () => {
                          if (locked) {
                            user ? setAdultModal(true) : setAuthModal(true);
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
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#FAF8F5]"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-[#EBCEAE]/50 px-1.5 py-0.5 text-[10px] font-bold text-[#5D695D]">
                              {String(p.sub_category_id || "").toUpperCase()}
                            </span>
                            <span className="rounded bg-[#FAF8F5] px-1.5 py-0.5 text-[10px] font-semibold text-[#E48C35]">
                              {p.prefix_tag}
                            </span>
                            {p.is_adult && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                19+
                              </span>
                            )}
                            <h2 className="truncate text-sm font-bold">
                              {locked ? "19세 성인인증 회원만 열람 가능합니다." : p.title}
                            </h2>
                          </div>
                          {mode === "card" && !locked && (
                            <p className="line-clamp-2 text-xs text-[#5D695D]">{p.content}</p>
                          )}
                          <div className="flex gap-3 text-[11px] text-[#AAA06D]">
                            <span>{p.author_nickname}</span>
                            <span className="font-bold text-[#E48C35]">♥ {p.like_count}</span>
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
            </>
          )}
        </main>

        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold">
              <Flame className="h-4 w-4 text-[#E48C35]" />인기글 TOP 5
            </h3>
            {[...posts]
              .sort((a, b) => b.like_count - a.like_count)
              .slice(0, 5)
              .map((hp, i) => (
                <div key={hp.id} className="py-1.5 text-xs">
                  <span className="mr-1.5 font-extrabold text-[#E48C35]">{i + 1}.</span>
                  {hp.is_adult && !canAdult ? "19+ 게시글" : hp.title}
                </div>
              ))}
          </div>
        </aside>
      </div>

      {authModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#EBCEAE] bg-white p-6">
            <div className="mb-4 flex justify-between">
              <h2 className="text-lg font-extrabold">{signUp ? "회원가입" : "로그인"}</h2>
              <button onClick={() => setAuthModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                setAuthError("");
                if (signUp) {
                  const cleanNick = nick.trim();
                  const { data, error } = await supabase.auth.signUp({
                    email,
                    password: pw,
                    options: { data: { nickname: cleanNick } }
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
                        is_adult_verified: false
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
                    password: pw
                  });
                  if (error) {
                    setAuthError("이메일 또는 비밀번호를 확인해 주세요.");
                    return;
                  }
                }
                location.reload();
              }}
              className="space-y-3"
            >
              {signUp && (
                <div className="space-y-1.5">
                  <input
                    required
                    value={nick}
                    onChange={e => setNick(e.target.value)}
                    placeholder="닉네임"
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  />
                  <p className="text-[11px] text-[#7A847A]">
                    닉네임은 가입 후 수정할 수 없습니다.
                  </p>
                  <input
                    type="number"
                    required
                    value={birth}
                    onChange={e => setBirth(e.target.value)}
                    placeholder="출생연도 (예: 1998)"
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  />
                </div>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="이메일"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                value={pw}
                onChange={e => setPw(e.target.value)}
                placeholder="비밀번호 (6자 이상)"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              {authError && <p className="text-xs font-semibold text-rose-600">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-bold text-white"
              >
                {signUp ? "가입하기" : "로그인"}
              </button>
            </form>
            <button
              onClick={() => {
                setAuthError("");
                setSignUp(!signUp);
              }}
              className="mt-3 w-full text-center text-xs font-bold text-[#E48C35]"
            >
              {signUp ? "로그인으로 전환" : "회원가입하기"}
            </button>
          </div>
        </div>
      )}

      {adultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#EBCEAE] bg-white p-6">
            <div className="mb-3 flex justify-between">
              <h2 className="text-lg font-extrabold">19세 수동 성인인증</h2>
              <button onClick={() => setAdultModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {canAdult ? (
              <p className="text-sm text-[#5D695D]">이미 성인인증이 완료된 계정입니다.</p>
            ) : (
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  if (!user || !proof) return;
                  await supabase.from("adult_requests").insert({
                    user_id: user.id,
                    user_email: user.email,
                    user_nickname: nickname || "회원",
                    birth_year: profile?.birth_year || null,
                    proof_image_url: proof
                  });
                  alert("인증 신청 완료! 관리자 승인 후 열람 가능합니다.");
                  setAdultModal(false);
                }}
                className="space-y-3"
              >
                <p className="text-xs text-[#5D695D]">
                  신분증에서 이름과 생년월일만 보이게 하고 뒷자리·사진은 가린 이미지를
                  올려주세요.
                </p>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const r = new FileReader();
                      r.onload = () => setProof(String(r.result));
                      r.readAsDataURL(f);
                    }
                  }}
                  className="w-full text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-bold text-white"
                >
                  인증 신청하기
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {writeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#EBCEAE] bg-white p-6">
            <div className="mb-4 flex justify-between">
              <h2 className="text-lg font-extrabold">새 글 작성</h2>
              <button onClick={() => setWriteModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                await supabase.from("posts").insert({
                  sub_category_id: wCat,
                  prefix_tag: wTag,
                  author_nickname: nickname || "무명의 모아",
                  title: wTitle,
                  content: wBody,
                  image_urls: wImg ? [wImg] : [],
                  embed_url: wUrl || null,
                  is_adult: wAdult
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
                  onChange={e => setWCat(e.target.value)}
                  className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-2 text-sm"
                >
                  {CATS.filter(m => m.id !== "notice" || isAdmin).map(m =>
                    m.subs.map(sItem => (
                      <option key={sItem.id} value={sItem.id}>
                        {m.name} · {sItem.name}
                      </option>
                    ))
                  )}
                </select>
                <select
                  value={wTag}
                  onChange={e => setWTag(e.target.value)}
                  className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-2 text-sm"
                >
                  {TAGS.filter(t => t !== "전체").map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                value={wTitle}
                onChange={e => setWTitle(e.target.value)}
                placeholder="제목"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={4}
                value={wBody}
                onChange={e => setWBody(e.target.value)}
                placeholder="내용"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <input
                value={wImg}
                onChange={e => setWImg(e.target.value)}
                placeholder="사진 이미지 URL (선택)"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <input
                value={wUrl}
                onChange={e => setWUrl(e.target.value)}
                placeholder="유튜브/영상 링크 (선택)"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={wAdult}
                  onChange={e => setWAdult(e.target.checked)}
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
            onClick={e => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-[#EBCEAE] bg-white p-6"
          >
            <div className="flex justify-between">
              <h2 className="text-lg font-extrabold">{active.title}</h2>
              <button onClick={() => setActive(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="whitespace-pre-line text-sm text-[#2C332C]">{active.content}</p>
            {active.image_urls?.map((u: string, i: number) => (
              <img
                key={i}
                src={u}
                alt=""
                className="w-full rounded-xl border border-[#EBCEAE]"
              />
            ))}
            <button
              onClick={async () => {
                await supabase
                  .from("posts")
                  .update({ like_count: active.like_count + 1 })
                  .eq("id", active.id);
                setActive({ ...active, like_count: active.like_count + 1 });
                loadPosts();
              }}
              className="rounded-full border border-[#E48C35] bg-[#F5B74E]/20 px-4 py-1.5 text-xs font-bold text-[#E48C35]"
            >
              ♥ 추천 {active.like_count}
            </button>
            <div className="space-y-2 border-t border-[#EBCEAE] pt-3">
              {comments.map((c, i) => (
                <div key={c.id} className="text-xs">
                  <strong className="text-[#E48C35]">
                    #{i + 1} {c.author_nickname}
                  </strong>
                  : {c.content}
                </div>
              ))}
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  const { data } = await supabase
                    .from("comments")
                    .insert({
                      post_id: active.id,
                      author_nickname: nickname || "무명의 모아",
                      content: cText,
                      is_post_author: false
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
                  onChange={e => setCText(e.target.value)}
                  placeholder="댓글 입력..."
                  className="flex-1 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#E48C35] px-3 py-1.5 text-xs font-bold text-white"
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
