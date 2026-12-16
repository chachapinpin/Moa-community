"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import {
  Bold,
  Crown,
  Eye,
  EyeOff,
  Film,
  Flame,
  Heart,
  Highlighter,
  ImagePlus,
  Italic,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  PenSquare,
  Quote,
  ShieldCheck,
  Sparkles,
  Strikethrough,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";

const ADMIN_EMAIL = "chachaping1021@gmail.com";

const CATS = [
  { id: "all", name: "전체", subs: [] },
  {
    id: "notice",
    name: "공지",
    subs: [
      { id: "notice-general", name: "공지" },
      { id: "notice-adult", name: "성인인증" },
    ],
  },
  {
    id: "domestic",
    name: "국내",
    subs: [
      { id: "domestic-singer", name: "가수" },
      { id: "domestic-actor", name: "배우" },
    ],
  },
  {
    id: "overseas",
    name: "해외",
    subs: [
      { id: "overseas-blgl", name: "BL&GL" },
      { id: "overseas-etc", name: "기타" },
    ],
  },
];

const BOARD_SUB_TAGS = ["떡밥&정보", "후기", "잡담"];
const NOTICE_SUB_TAGS = ["공지", "안내", "이벤트", "점검"];

function getCategoryLabels(catCode: string) {
  const map: Record<string, string> = {
    "notice-general": "공지 · 공지",
    "notice-adult": "공지 · 성인인증",
    "domestic-singer": "국내 · 가수",
    "domestic-actor": "국내 · 배우",
    "overseas-blgl": "해외 · BL&GL",
    "overseas-etc": "해외 · 기타",
  };
  return map[catCode] || "";
}

function resolveMainFromSub(subCode: string) {
  if (subCode.startsWith("notice")) return "notice";
  if (subCode.startsWith("overseas")) return "overseas";
  return "domestic";
}

function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);
}

function renderInlineFormatting(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|==[^=]+==)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[#2C332C]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
      return (
        <del key={idx} className="text-[#7A847A] line-through">
          {part.slice(2, -2)}
        </del>
      );
    }
    if (part.startsWith("==") && part.endsWith("==") && part.length > 4) {
      return (
        <mark
          key={idx}
          className="rounded bg-[#EBCEAE]/60 px-1 py-0.5 text-[#2C332C]"
        >
          {part.slice(2, -2)}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedContent({ text }: { text: string }) {
  const blocks = String(text || "").split(/(\[spoiler\][\s\S]*?\[\/spoiler\])/g);

  return (
    <div className="space-y-3 text-base leading-relaxed text-[#2C332C]">
      {blocks.map((block, bIdx) => {
        if (block.startsWith("[spoiler]") && block.endsWith("[/spoiler]")) {
          const inner = block.slice(9, -10).trim();
          return (
            <details
              key={bIdx}
              className="rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-4 py-2.5"
            >
              <summary className="cursor-pointer select-none text-sm font-extrabold text-[#E48C35]">
                스포일러 보기 (클릭해서 펼치기)
              </summary>
              <div className="mt-2 whitespace-pre-wrap border-t border-[#EBCEAE]/60 pt-2 text-sm">
                {renderInlineFormatting(inner)}
              </div>
            </details>
          );
        }

        const lines = block.split("\n");
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              if (line.startsWith("> ")) {
                return (
                  <blockquote
                    key={lIdx}
                    className="border-l-4 border-[#E48C35] bg-[#FAF8F5] py-1.5 pl-3 pr-2 text-sm text-[#4A534A]"
                  >
                    {renderInlineFormatting(line.slice(2))}
                  </blockquote>
                );
              }
              return (
                <p key={lIdx} className="min-h-[1.25rem] whitespace-pre-wrap">
                  {renderInlineFormatting(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const [posts, setPosts] = useState<any[]>([]);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>(
    {}
  );
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [likeBusy, setLikeBusy] = useState(false);

  const [siteTitle, setSiteTitle] = useState("");
  const [bannerUrl, setBannerUrl] = useState("/moa%20logo.png");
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
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [wMain, setWMain] = useState("domestic");
  const [wSub, setWSub] = useState("domestic-singer");
  const [wTag, setWTag] = useState("떡밥&정보");
  const [wTitle, setWTitle] = useState("");
  const [wBody, setWBody] = useState("");
  const [wMedia, setWMedia] = useState<string[]>([]);
  const [wMediaUrlInput, setWMediaUrlInput] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [wUrl, setWUrl] = useState("");
  const [wAdult, setWAdult] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [active, setActive] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [cText, setCText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const writeMainOptions = useMemo(() => {
    return CATS.filter((c) => c.id !== "all" && (c.id !== "notice" || isAdmin));
  }, [isAdmin]);

  const writeSubOptions = useMemo(() => {
    const found = CATS.find((c) => c.id === wMain);
    if (!found) return [];
    return found.subs.filter((s) => s.id !== "notice-adult");
  }, [wMain]);

  const isNoticeWrite = wMain === "notice";
  const writeTagOptions = isNoticeWrite ? NOTICE_SUB_TAGS : BOARD_SUB_TAGS;

  function handleWMainChange(nextMain: string) {
    if (nextMain === "notice" && !isAdmin) {
      alert("공지사항은 관리자만 작성할 수 있습니다.");
      return;
    }
    setWMain(nextMain);
    const found = CATS.find((c) => c.id === nextMain);
    const firstValidSub = found?.subs.find((s) => s.id !== "notice-adult");
    if (firstValidSub) {
      setWSub(firstValidSub.id);
    }
    if (nextMain === "notice") {
      setWTag(NOTICE_SUB_TAGS[0]);
      setWAdult(false);
    } else if (NOTICE_SUB_TAGS.includes(wTag)) {
      setWTag(BOARD_SUB_TAGS[0]);
    }
  }

  function goHome() {
    setMain("all");
    setSub("all");
    setTag("전체");
    setQ("");
    setActive(null);
  }

  function openWriteModal() {
    if (main === "notice" && !isAdmin) {
      alert("공지사항은 관리자만 작성할 수 있습니다.");
      return;
    }

    let targetMain = "domestic";
    let targetSub = "domestic-singer";

    if (main !== "all") {
      targetMain = main;
      if (targetMain === "notice" && !isAdmin) {
        targetMain = "domestic";
      }
      const found = CATS.find((c) => c.id === targetMain);
      const validSubs =
        found?.subs.filter((s) => s.id !== "notice-adult") || [];
      const matchedSub = validSubs.find((s) => s.id === sub);
      targetSub = matchedSub
        ? matchedSub.id
        : validSubs[0]?.id || "domestic-singer";
    }

    setEditingPostId(null);
    setWMain(targetMain);
    setWSub(targetSub);

    if (targetMain === "notice") {
      setWTag(NOTICE_SUB_TAGS[0]);
      setWAdult(false);
    } else {
      setWTag(
        tag !== "전체" && BOARD_SUB_TAGS.includes(tag) ? tag : BOARD_SUB_TAGS[0]
      );
      setWAdult(false);
    }

    setWTitle("");
    setWBody("");
    setWMedia([]);
    setWMediaUrlInput("");
    setWUrl("");
    setWriteModal(true);
  }

  function openEditModal(post: any) {
    const resolvedMain = resolveMainFromSub(post.category || "domestic-singer");
    setEditingPostId(post.id);
    setWMain(resolvedMain);
    setWSub(post.category || "domestic-singer");
    setWTag(
      post.prefix_tag ||
        (resolvedMain === "notice" ? NOTICE_SUB_TAGS[0] : BOARD_SUB_TAGS[0])
    );
    setWTitle(post.title || "");
    setWBody(post.content || "");
    setWMedia(Array.isArray(post.image_urls) ? post.image_urls : []);
    setWMediaUrlInput("");
    setWUrl(post.external_url || "");
    setWAdult(!!post.is_adult);
    setWriteModal(true);
  }

  function applyFormat(
    prefix: string,
    suffix: string,
    placeholder: string
  ) {
    const el = bodyRef.current;
    if (!el) {
      setWBody((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? wBody.length;
    const end = el.selectionEnd ?? wBody.length;
    const selected = wBody.slice(start, end) || placeholder;
    const next =
      wBody.slice(0, start) + prefix + selected + suffix + wBody.slice(end);
    setWBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  async function handleMediaFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0 || !user) return;

    setUploadingMedia(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 30 * 1024 * 1024) {
          alert(`"${file.name}" 파일이 30MB를 초과하여 건너뛰었습니다.`);
          continue;
        }
        const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
        const safeName = `${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;
        const filePath = `posts/${user.id}/${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("site-assets")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type || undefined,
          });

        if (uploadError) {
          alert(`업로드 실패 (${file.name}): ${uploadError.message}`);
          continue;
        }

        const { data: pub } = supabase.storage
          .from("site-assets")
          .getPublicUrl(filePath);
        if (pub?.publicUrl) {
          uploadedUrls.push(pub.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        setWMedia((prev) => [...prev, ...uploadedUrls]);
      }
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function addManualMediaUrl() {
    const trimmed = wMediaUrlInput.trim();
    if (!trimmed) return;
    setWMedia((prev) => [...prev, trimmed]);
    setWMediaUrlInput("");
  }

  async function loadPosts() {
    const { data } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });
    setPosts(data || []);

    const { data: allComments } = await supabase
      .from("comments")
      .select("post_id");
    if (allComments) {
      const counts: Record<string, number> = {};
      for (const c of allComments) {
        if (c.post_id) {
          counts[c.post_id] = (counts[c.post_id] || 0) + 1;
        }
      }
      setCommentCounts(counts);
    }
  }

  async function loadUserLikes(userId: string) {
    const { data } = await supabase
      .from("post_likes")
      .select("post_id")
      .eq("user_id", userId);
    if (data) {
      setLikedPostIds(new Set(data.map((row: any) => row.post_id)));
    }
  }

  async function openPostDetail(post: any) {
    setEditingCommentId(null);
    setEditingCommentText("");

    let viewedIds: string[] = [];
    try {
      const raw = localStorage.getItem("moa_viewed_posts");
      viewedIds = raw ? JSON.parse(raw) : [];
    } catch {
      viewedIds = [];
    }

    const alreadyViewed = viewedIds.includes(post.id);
    const nextViews = alreadyViewed
      ? post.view_count || 0
      : (post.view_count || 0) + 1;
    const updatedPost = { ...post, view_count: nextViews };
    setActive(updatedPost);

    if (!alreadyViewed) {
      try {
        localStorage.setItem(
          "moa_viewed_posts",
          JSON.stringify([...viewedIds.slice(-300), post.id])
        );
      } catch {}

      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id ? { ...item, view_count: nextViews } : item
        )
      );

      supabase
        .from("posts")
        .update({ view_count: nextViews })
        .eq("id", post.id)
        .then(() => {});
    }

    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("post_id", post.id)
      .order("created_at");
    const list = data || [];
    setComments(list);
    setCommentCounts((prev) => ({ ...prev, [post.id]: list.length }));
  }

  async function handleToggleLike() {
    if (!active) return;
    if (!user) {
      alert("로그인 후 좋아요를 누를 수 있습니다.");
      return;
    }
    if (likeBusy) return;
    setLikeBusy(true);

    try {
      const alreadyLiked = likedPostIds.has(active.id);
      if (alreadyLiked) {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", active.id)
          .eq("user_id", user.id);
        if (error) {
          alert("좋아요 취소 실패: " + error.message);
          return;
        }
        const nextCount = Math.max(0, (active.like_count || 0) - 1);
        await supabase
          .from("posts")
          .update({ like_count: nextCount })
          .eq("id", active.id);

        const nextSet = new Set(likedPostIds);
        nextSet.delete(active.id);
        setLikedPostIds(nextSet);
        setActive({ ...active, like_count: nextCount });
        setPosts((prev) =>
          prev.map((item) =>
            item.id === active.id ? { ...item, like_count: nextCount } : item
          )
        );
      } else {
        const { error } = await supabase
          .from("post_likes")
          .insert({ post_id: active.id, user_id: user.id });
        if (error) {
          if (error.code === "23505") {
            const nextSet = new Set(likedPostIds);
            nextSet.add(active.id);
            setLikedPostIds(nextSet);
          } else {
            alert("좋아요 처리 실패: " + error.message);
          }
          return;
        }
        const nextCount = (active.like_count || 0) + 1;
        await supabase
          .from("posts")
          .update({ like_count: nextCount })
          .eq("id", active.id);

        const nextSet = new Set(likedPostIds);
        nextSet.add(active.id);
        setLikedPostIds(nextSet);
        setActive({ ...active, like_count: nextCount });
        setPosts((prev) =>
          prev.map((item) =>
            item.id === active.id ? { ...item, like_count: nextCount } : item
          )
        );
      }
    } finally {
      setLikeBusy(false);
    }
  }

  async function handleDeletePost(post: any) {
    if (!confirm("정말 이 게시글을 삭제하시겠습니까?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", post.id);
    if (error) {
      alert("게시글 삭제 실패: " + error.message);
      return;
    }
    setActive(null);
    loadPosts();
  }

  async function handleUpdateComment(commentId: string) {
    const trimmed = editingCommentText.trim();
    if (!trimmed) return;
    const { error } = await supabase
      .from("comments")
      .update({ content: trimmed })
      .eq("id", commentId);
    if (error) {
      alert("댓글 수정 실패: " + error.message);
      return;
    }
    setEditingCommentId(null);
    setEditingCommentText("");
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, content: trimmed } : c))
    );
  }

  async function handleDeleteComment(commentId: string) {
    if (!active) return;
    if (!confirm("이 댓글을 삭제하시겠습니까?")) return;
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);
    if (error) {
      alert("댓글 삭제 실패: " + error.message);
      return;
    }
    const nextList = comments.filter((c) => c.id !== commentId);
    setComments(nextList);
    setCommentCounts((prev) => ({ ...prev, [active.id]: nextList.length }));
  }

  async function loadSiteSettings() {
    const { data } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    if (data?.main_banner_url) setBannerUrl(data.main_banner_url);
    if (data?.site_title) {
      setSiteTitle(data.site_title);
      if (typeof document !== "undefined") {
        document.title = data.site_title;
      }
    }
  }

  async function syncAuthUser(currentUser: any) {
    if (!currentUser) {
      setUser(null);
      setProfile(null);
      setNickname("");
      setIsAdmin(false);
      setHasPendingReq(false);
      setLikedPostIds(new Set());
      return;
    }

    setUser(currentUser);
    loadUserLikes(currentUser.id);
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
  const isDefaultHome = main === "all" && sub === "all" && !q.trim();
  const filterTags =
    main === "notice"
      ? ["전체", ...NOTICE_SUB_TAGS]
      : ["전체", ...BOARD_SUB_TAGS];
  const canWriteHere = !!user && (main !== "notice" || isAdmin);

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
    if ((wMain === "notice" || wSub.startsWith("notice")) && !isAdmin) {
      alert("공지사항은 관리자만 작성할 수 있습니다.");
      return;
    }
    if (uploadingMedia) {
      alert("미디어 업로드가 끝날 때까지 잠시만 기다려 주세요.");
      return;
    }

    const finalMedia = wMediaUrlInput.trim()
      ? [...wMedia, wMediaUrlInput.trim()]
      : wMedia;

    const resolvedAuthorName = isNoticeWrite
      ? "관리자"
      : nickname || "회원";

    if (editingPostId) {
      const payload = {
        author_nickname: resolvedAuthorName,
        category: wSub,
        prefix_tag: wTag,
        title: wTitle.trim(),
        content: wBody.trim(),
        image_urls: finalMedia,
        external_url: wUrl.trim() || null,
        is_adult: isNoticeWrite ? false : wAdult,
      };
      const { error } = await supabase
        .from("posts")
        .update(payload)
        .eq("id", editingPostId);
      if (error) {
        alert("글 수정 실패: " + error.message);
        return;
      }
      if (active && active.id === editingPostId) {
        setActive({ ...active, ...payload });
      }
    } else {
      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        author_nickname: resolvedAuthorName,
        category: wSub,
        prefix_tag: wTag,
        title: wTitle.trim(),
        content: wBody.trim(),
        image_urls: finalMedia,
        external_url: wUrl.trim() || null,
        is_adult: isNoticeWrite ? false : wAdult,
      });
      if (error) {
        alert("글 등록 실패: " + error.message);
        return;
      }
    }

    setEditingPostId(null);
    setWTitle("");
    setWBody("");
    setWMedia([]);
    setWMediaUrlInput("");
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

  // 사이트 타이틀이 "모두의 마음을 모아 : MOA"처럼 ':'로 나뉘면 위/아래로, 아니면 단일 타이틀로 표시
  const titleParts = useMemo(() => {
    const raw = siteTitle.trim();
    if (!raw) return { main: "모아", sub: "MOA" };
    if (raw.includes(":")) {
      const [left, ...rest] = raw.split(":");
      return { main: left.trim(), sub: rest.join(":").trim() };
    }
    return { main: raw, sub: "" };
  }, [siteTitle]);

  return (
    <div className="min-h-screen w-full bg-[#FAF8F5] text-[#2C332C]">
      {/* 1. 상단 헤더: 관리자 설정의 사이트 타이틀과 실시간 연동 */}
      <header className="w-full bg-[#F7D070]">
        <div className="flex w-full items-center justify-center px-3 py-5 sm:px-4">
          <button
            type="button"
            onClick={goHome}
            className="flex flex-col items-center justify-center rounded-xl px-6 py-1 transition hover:opacity-85"
            title="메인 홈으로 이동"
          >
            <span className="text-2xl font-extrabold leading-tight tracking-tight text-white">
              {titleParts.main}
            </span>
            {titleParts.sub && (
              <span className="mt-0.5 text-xs font-extrabold tracking-[0.22em] text-white">
                {titleParts.sub}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 2. 와이드 게시판 네비게이션 바 */}
      <div className="w-full border-b border-[#EBCEAE] bg-white shadow-[0_2px_10px_rgba(228,140,53,0.04)]">
        <nav className="w-full px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setMain(c.id);
                  setSub(c.subs[0]?.id || "all");
                  setTag("전체");
                }}
                className={`rounded-xl px-4 py-2 text-sm font-extrabold transition ${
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
            <div className="mt-2.5 flex flex-wrap gap-2 border-t border-[#EBCEAE]/60 pt-2.5">
              {activeCat.subs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSub(s.id);
                    setTag("전체");
                  }}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${
                    sub === s.id
                      ? "border-[#E48C35] bg-[#EBCEAE]/30 text-[#E48C35]"
                      : "border-[#EBCEAE] bg-[#FAF8F5] text-[#7A847A] hover:text-[#2C332C]"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </nav>
      </div>

      {/* 3. 풀와이드 3컬럼 본문 */}
      <div className="w-full px-3 py-4 sm:px-4">
        <div className="grid w-full grid-cols-1 items-start gap-3 lg:grid-cols-[235px_minmax(0,1fr)_250px]">
          {/* 좌측 끝: 로그인 / 회원 / 글쓰기 영역 */}
          <aside className="space-y-3">
            <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
              {user ? (
                <div className="space-y-3 text-base">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-extrabold text-[#2C332C]">
                      {nickname}
                    </span>
                    <button
                      type="button"
                      onClick={() => supabase.auth.signOut()}
                      className="flex items-center gap-1 text-sm font-medium text-[#7A847A] hover:text-[#2C332C]"
                    >
                      <LogOut className="h-4 w-4" /> 로그아웃
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canAdult ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-1 text-xs font-bold text-[#E48C35]">
                        <ShieldCheck className="h-3.5 w-3.5" /> 19+ 인증됨
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAdultModal(true)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#EBCEAE] bg-[#FAF8F5] px-3 py-1 text-xs font-bold text-[#2C332C] hover:border-[#E48C35]"
                      >
                        <Lock className="h-3.5 w-3.5 text-[#E48C35]" />
                        {hasPendingReq ? "성인인증 심사중" : "19+ 성인인증 신청"}
                      </button>
                    )}

                    {isAdmin && (
                      <Link
                        href="/admin"
                        className="inline-flex items-center gap-1 rounded-full bg-[#3D463D] px-3 py-1 text-xs font-bold text-white hover:opacity-90"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> 회원관리
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAuth} className="space-y-2.5 text-sm">
                  <div className="mb-1 flex gap-1 rounded-xl bg-[#FAF8F5] p-1 text-sm font-bold">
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
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
                  />
                  <input
                    type="password"
                    required
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    placeholder="비밀번호"
                    className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
                  />

                  {signUp && (
                    <>
                      <input
                        value={nick}
                        onChange={(e) => setNick(e.target.value)}
                        placeholder="닉네임"
                        className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
                      />
                      <p className="text-xs text-[#7A847A]">
                        ※ 가입 후 닉네임 변경이 불가합니다.
                      </p>
                      <input
                        type="number"
                        value={birth}
                        onChange={(e) => setBirth(e.target.value)}
                        placeholder="출생연도 (예: 1998)"
                        className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
                      />
                    </>
                  )}

                  {authError && (
                    <p className="text-xs font-bold text-red-500">{authError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#E48C35] py-2.5 text-sm font-extrabold text-white"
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

            {canWriteHere ? (
              <button
                type="button"
                onClick={openWriteModal}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E48C35] py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#d47d27]"
              >
                <PenSquare className="h-4 w-4" /> 글쓰기
              </button>
            ) : (
              user &&
              main === "notice" && (
                <div className="rounded-2xl border border-[#EBCEAE] bg-white px-4 py-3.5 text-center text-xs font-bold text-[#7A847A]">
                  공지사항은 관리자만 작성할 수 있습니다.
                </div>
              )
            )}
          </aside>

          {/* 중앙: 메인 이미지(배너) 및 게시판 글 목록 영역 */}
          <main className="min-w-0 space-y-3.5">
            {isDefaultHome ? (
              <section className="overflow-hidden rounded-2xl border border-[#EBCEAE] bg-white shadow-[0_4px_20px_rgba(228,140,53,0.08)]">
                <div className="aspect-[16/8.5] max-h-[680px] w-full bg-[#FAF8F5]">
                  <img
                    src={bannerUrl}
                    alt="메인 배너 이미지"
                    className="h-full w-full object-cover"
                  />
                </div>
              </section>
            ) : sub === "notice-adult" ? (
              <div className="space-y-3.5 rounded-2xl border border-[#EBCEAE] bg-white p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold">
                    19+ 성인인증 신청 안내
                  </h2>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setPreviewAdultForm((v) => !v)}
                      className="rounded-lg border border-[#EBCEAE] px-3 py-1.5 text-xs font-bold text-[#E48C35]"
                    >
                      {previewAdultForm
                        ? "관리자 안내 보기"
                        : "신청 폼 미리보기"}
                    </button>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-[#7A847A]">
                  성인 전용 게시물 열람을 위해 출생연도 확인 후 관리자가
                  수동으로 승인합니다.
                </p>
                {(!isAdmin || previewAdultForm) && (
                  <form
                    onSubmit={submitAdultRequest}
                    className="space-y-3 pt-2"
                  >
                    <textarea
                      required
                      rows={3}
                      value={proof}
                      onChange={(e) => setProof(e.target.value)}
                      placeholder="출생연도 및 성인인증 확인 메모를 남겨주세요."
                      className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-3.5 text-sm outline-none focus:border-[#E48C35]"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#E48C35] px-5 py-2.5 text-sm font-extrabold text-white"
                    >
                      성인인증 신청하기
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {filterTags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTag(t)}
                        className={`rounded-lg px-3.5 py-1.5 text-sm font-bold ${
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
                      className={`rounded p-1.5 ${
                        mode === "list" ? "bg-[#EBCEAE]/40 text-[#E48C35]" : ""
                      }`}
                    >
                      <List className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("card")}
                      className={`rounded p-1.5 ${
                        mode === "card" ? "bg-[#EBCEAE]/40 text-[#E48C35]" : ""
                      }`}
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {filtered.length === 0 ? (
                  <div className="rounded-2xl border border-[#EBCEAE] bg-white py-16 text-center text-base text-[#7A847A]">
                    조건에 맞는 게시글이 없습니다.
                  </div>
                ) : (
                  <div
                    className={
                      mode === "card"
                        ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                        : "space-y-3"
                    }
                  >
                    {filtered.map((p) => {
                      const locked = p.is_adult && !canAdult;
                      const firstMedia = !locked ? p.image_urls?.[0] : null;
                      const catLabel = getCategoryLabels(p.category);
                      const cCount = commentCounts[p.id] || 0;
                      const isLiked = likedPostIds.has(p.id);
                      const isNoticePost = String(p.category || "").startsWith(
                        "notice"
                      );
                      return (
                        <article
                          key={p.id}
                          onClick={() => {
                            if (locked) {
                              alert("19세 성인인증 회원만 열람 가능합니다.");
                              return;
                            }
                            openPostDetail(p);
                          }}
                          className="cursor-pointer rounded-2xl border border-[#EBCEAE] bg-white p-5 transition hover:border-[#E48C35]"
                        >
                          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                            {catLabel && (
                              <span className="rounded-md bg-[#EBCEAE]/35 px-2.5 py-0.5 font-bold text-[#7A5630]">
                                {catLabel}
                              </span>
                            )}
                            <span className="rounded-md border border-[#EBCEAE] bg-[#FAF8F5] px-2.5 py-0.5 font-bold text-[#E48C35]">
                              {p.prefix_tag || "잡담"}
                            </span>
                            {p.is_adult && (
                              <span className="rounded-md bg-red-50 px-2 py-0.5 font-extrabold text-red-500">
                                19+
                              </span>
                            )}
                            {isNoticePost ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#3D463D] px-2 py-0.5 font-extrabold text-white">
                                <Crown className="h-3 w-3 text-[#F7D070]" />{" "}
                                관리자
                              </span>
                            ) : (
                              <span className="text-[#7A847A]">
                                {p.author_nickname}
                              </span>
                            )}
                          </div>
                          <h3 className="text-lg font-extrabold text-[#2C332C]">
                            {locked
                              ? "19세 성인인증 회원만 열람 가능합니다."
                              : p.title}
                          </h3>
                          {firstMedia &&
                            (isVideoUrl(firstMedia) ? (
                              <video
                                src={firstMedia}
                                muted
                                loop
                                playsInline
                                className="mt-3.5 max-h-[480px] w-full rounded-xl bg-black object-cover"
                              />
                            ) : (
                              <img
                                src={firstMedia}
                                alt=""
                                className="mt-3.5 max-h-[480px] w-full rounded-xl object-cover"
                              />
                            ))}

                          <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs font-bold text-[#7A847A]">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="h-3.5 w-3.5" /> 조회{" "}
                              {p.view_count || 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3.5 w-3.5" /> 댓글{" "}
                              {cCount}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#E48C35]">
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  isLiked ? "fill-[#E48C35]" : ""
                                }`}
                              />{" "}
                              좋아요 {p.like_count || 0}
                            </span>
                            {Array.isArray(p.image_urls) &&
                              p.image_urls.length > 1 && (
                                <span className="ml-auto text-xs text-[#7A847A]">
                                  +{p.image_urls.length - 1}개 미디어
                                </span>
                              )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </main>

          {/* 우측 끝: 인기글 TOP 5 + 검색 영역 */}
          <aside className="space-y-3">
            <div className="rounded-2xl border border-[#EBCEAE] bg-white p-4 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
              <h3 className="mb-3.5 flex items-center gap-1.5 text-base font-extrabold">
                <Flame className="h-4 w-4 text-[#E48C35]" /> 인기글 TOP 5
              </h3>
              {topPosts.length === 0 ? (
                <p className="py-3 text-center text-sm text-[#7A847A]">
                  아직 등록된 인기글이 없어요.
                </p>
              ) : (
                <div className="space-y-3">
                  {topPosts.map((hp, i) => {
                    const locked = hp.is_adult && !canAdult;
                    const thumb = !locked ? hp.image_urls?.[0] : null;
                    return (
                      <div
                        key={hp.id}
                        onClick={() => {
                          if (locked) {
                            alert("19세 성인인증 회원만 열람 가능합니다.");
                            return;
                          }
                          openPostDetail(hp);
                        }}
                        className="flex cursor-pointer items-center justify-between gap-2 text-sm hover:text-[#E48C35]"
                      >
                        <div className="min-w-0 flex-1 truncate font-medium">
                          <span className="mr-1.5 font-extrabold text-[#E48C35]">
                            {i + 1}.
                          </span>
                          {locked ? "19+ 게시글" : hp.title}
                        </div>
                        {thumb &&
                          (isVideoUrl(thumb) ? (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#EBCEAE] bg-[#FAF8F5] text-[#E48C35]">
                              <Film className="h-4 w-4" />
                            </div>
                          ) : (
                            <img
                              src={thumb}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg border border-[#EBCEAE] object-cover"
                            />
                          ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#EBCEAE] bg-white p-3.5 shadow-[0_2px_12px_rgba(228,140,53,0.05)]">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="게시글 제목 · 내용 검색"
                className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
              />
            </div>
          </aside>
        </div>
      </div>

      {/* 넓은 글쓰기 / 수정 모달 */}
      {writeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={submitPost}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EBCEAE] pb-3">
              <h3 className="text-lg font-extrabold text-[#2C332C]">
                {editingPostId ? "게시글 수정" : "새 글 작성"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setWriteModal(false);
                  setEditingPostId(null);
                }}
                className="rounded-lg px-2.5 py-1 text-sm font-bold text-[#7A847A] hover:bg-[#FAF8F5] hover:text-[#2C332C]"
              >
                닫기
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#7A847A]">
                  대분류
                </label>
                <select
                  value={wMain}
                  onChange={(e) => handleWMainChange(e.target.value)}
                  className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#E48C35]"
                >
                  {writeMainOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#7A847A]">
                  중분류
                </label>
                <select
                  value={wSub}
                  onChange={(e) => setWSub(e.target.value)}
                  className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#E48C35]"
                >
                  {writeSubOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#7A847A]">
                  소분류
                </label>
                <select
                  value={wTag}
                  onChange={(e) => setWTag(e.target.value)}
                  className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#E48C35]"
                >
                  {writeTagOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              required
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              placeholder="제목을 입력하세요"
              className="w-full rounded-xl border border-[#EBCEAE] px-4 py-3 text-base font-bold outline-none focus:border-[#E48C35]"
            />

            <div className="overflow-hidden rounded-xl border border-[#EBCEAE] focus-within:border-[#E48C35]">
              <div className="flex flex-wrap items-center gap-1 border-b border-[#EBCEAE] bg-[#FAF8F5] px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => applyFormat("**", "**", "굵은 텍스트")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold text-[#2C332C] hover:bg-white"
                  title="굵게"
                >
                  <Bold className="h-3.5 w-3.5" /> 굵게
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat("*", "*", "기울임 텍스트")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#2C332C] hover:bg-white"
                  title="기울임"
                >
                  <Italic className="h-3.5 w-3.5" /> 기울임
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat("~~", "~~", "취소선 텍스트")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#2C332C] hover:bg-white"
                  title="취소선"
                >
                  <Strikethrough className="h-3.5 w-3.5" /> 취소선
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat("==", "==", "강조 문구")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#E48C35] hover:bg-white"
                  title="형광펜 강조"
                >
                  <Highlighter className="h-3.5 w-3.5" /> 형광펜
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat("\n> ", "\n", "인용 문구")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#2C332C] hover:bg-white"
                  title="인용구"
                >
                  <Quote className="h-3.5 w-3.5" /> 인용구
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyFormat(
                      "\n[spoiler]\n",
                      "\n[/spoiler]\n",
                      "스포일러 내용을 입력하세요"
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-[#2C332C] hover:bg-white"
                  title="스포일러 접기"
                >
                  <EyeOff className="h-3.5 w-3.5" /> 스포일러
                </button>
              </div>
              <textarea
                ref={bodyRef}
                required
                rows={9}
                value={wBody}
                onChange={(e) => setWBody(e.target.value)}
                placeholder="자유롭게 이야기를 작성해 보세요. 위 버튼으로 굵게, 형광펜, 인용구, 스포일러 접기를 넣을 수 있어요."
                className="w-full resize-y p-4 text-base leading-relaxed outline-none"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-[#2C332C]">
                    사진 · GIF · 짧은 동영상 첨부
                  </div>
                  <div className="text-xs text-[#7A847A]">
                    JPG, PNG, GIF, MP4, WebM, MOV (파일당 최대 30MB, 여러 개 선택 가능)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E48C35] bg-white px-3.5 py-2 text-xs font-extrabold text-[#E48C35] shadow-2xs transition hover:bg-[#EBCEAE]/25 disabled:opacity-50"
                >
                  <ImagePlus className="h-4 w-4" />
                  {uploadingMedia ? "업로드 중..." : "파일 직접 선택"}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={handleMediaFiles}
                  className="hidden"
                />
              </div>

              {wMedia.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {wMedia.map((url, idx) => (
                    <div
                      key={idx}
                      className="group relative overflow-hidden rounded-xl border border-[#EBCEAE] bg-white"
                    >
                      {isVideoUrl(url) ? (
                        <video
                          src={url}
                          muted
                          loop
                          playsInline
                          className="h-28 w-full bg-black object-cover"
                        />
                      ) : (
                        <img
                          src={url}
                          alt=""
                          className="h-28 w-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setWMedia((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/65 p-1 text-white hover:bg-black"
                        title="첨부 삭제"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={wMediaUrlInput}
                  onChange={(e) => setWMediaUrlInput(e.target.value)}
                  placeholder="또는 외부 이미지/GIF 주소 직접 붙여넣기"
                  className="flex-1 rounded-xl border border-[#EBCEAE] bg-white px-3 py-2 text-xs outline-none focus:border-[#E48C35]"
                />
                <button
                  type="button"
                  onClick={addManualMediaUrl}
                  className="rounded-xl border border-[#EBCEAE] bg-white px-3 py-2 text-xs font-bold text-[#2C332C] hover:border-[#E48C35]"
                >
                  추가
                </button>
              </div>
            </div>

            <input
              value={wUrl}
              onChange={(e) => setWUrl(e.target.value)}
              placeholder="관련 외부 링크 URL (예: X/트위터, 유튜브 링크 - 선택)"
              className="w-full rounded-xl border border-[#EBCEAE] px-3.5 py-2.5 text-sm outline-none focus:border-[#E48C35]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {!isNoticeWrite ? (
                <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-[#2C332C]">
                  <input
                    type="checkbox"
                    checked={wAdult}
                    onChange={(e) => setWAdult(e.target.checked)}
                    className="h-4 w-4 accent-[#E48C35]"
                  />
                  19+ 성인 전용 게시물로 설정
                </label>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E48C35]">
                  <Crown className="h-3.5 w-3.5" /> 공지사항은 작성자가 &apos;관리자&apos;로 표시됩니다.
                </span>
              )}

              <button
                type="submit"
                disabled={uploadingMedia}
                className="ml-auto rounded-xl bg-[#E48C35] px-8 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-[#d47d27] disabled:opacity-50"
              >
                {uploadingMedia
                  ? "미디어 업로드 중..."
                  : editingPostId
                  ? "수정 완료"
                  : "등록하기"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 게시글 상세 모달 */}
      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {getCategoryLabels(active.category) && (
                  <span className="rounded-md bg-[#EBCEAE]/35 px-2.5 py-0.5 text-xs font-bold text-[#7A5630]">
                    {getCategoryLabels(active.category)}
                  </span>
                )}
                <span className="rounded-md border border-[#EBCEAE] bg-[#FAF8F5] px-2.5 py-0.5 text-xs font-bold text-[#E48C35]">
                  {active.prefix_tag}
                </span>
                {active.is_adult && (
                  <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-extrabold text-red-500">
                    19+
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {user && active.user_id === user.id && (
                  <button
                    type="button"
                    onClick={() => openEditModal(active)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EBCEAE] bg-[#FAF8F5] px-2.5 py-1 text-xs font-bold text-[#2C332C] hover:border-[#E48C35]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#E48C35]" /> 수정
                  </button>
                )}
                {user && (active.user_id === user.id || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(active)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> 삭제
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  className="rounded-lg px-2 py-1 text-sm font-bold text-[#7A847A] hover:text-[#2C332C]"
                >
                  닫기
                </button>
              </div>
            </div>

            <h2 className="text-xl font-extrabold text-[#2C332C]">
              {active.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-bold text-[#7A847A]">
              {String(active.category || "").startsWith("notice") ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#3D463D] px-2 py-0.5 text-white">
                  <Crown className="h-3 w-3 text-[#F7D070]" /> 관리자
                </span>
              ) : (
                <span>작성자: {active.author_nickname}</span>
              )}
              <span>·</span>
              <span>조회 {active.view_count || 0}</span>
              <span>·</span>
              <span>댓글 {comments.length}</span>
              <span>·</span>
              <span className="text-[#E48C35]">
                좋아요 {active.like_count || 0}
              </span>
            </div>

            <div className="mt-4">
              <FormattedContent text={active.content} />
            </div>

            {Array.isArray(active.image_urls) &&
              active.image_urls.map((src: string, idx: number) =>
                isVideoUrl(src) ? (
                  <video
                    key={idx}
                    src={src}
                    controls
                    playsInline
                    className="mt-4 max-h-[560px] w-full rounded-xl bg-black object-contain"
                  />
                ) : (
                  <img
                    key={idx}
                    src={src}
                    alt=""
                    className="mt-4 w-full rounded-xl object-cover"
                  />
                )
              )}

            {active.external_url && (
              <a
                href={active.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 block truncate rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-bold text-[#E48C35] hover:underline"
              >
                🔗 관련 링크: {active.external_url}
              </a>
            )}

            <div className="mt-5 flex items-center gap-2 border-t border-[#EBCEAE] pt-4">
              <button
                type="button"
                disabled={likeBusy}
                onClick={handleToggleLike}
                className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-extrabold transition ${
                  likedPostIds.has(active.id)
                    ? "border-[#E48C35] bg-[#E48C35] text-white"
                    : "border-[#EBCEAE] bg-white text-[#E48C35] hover:bg-[#FAF8F5]"
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
                {likedPostIds.has(active.id) ? "좋아요 취소" : "좋아요"} (
                {active.like_count || 0})
              </button>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[#EBCEAE] pt-4">
              <div className="flex items-center gap-1.5 text-sm font-extrabold">
                <MessageSquare className="h-4 w-4" /> 댓글 {comments.length}
              </div>
              {comments.map((c) => {
                const isCommentOwner = user && c.user_id === user.id;
                const canDeleteComment =
                  user && (c.user_id === user.id || isAdmin);
                const isEditingThis = editingCommentId === c.id;

                return (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[#FAF8F5] p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#2C332C]">
                        {c.author_nickname}
                      </span>
                      {!isEditingThis && (isCommentOwner || canDeleteComment) && (
                        <div className="flex items-center gap-2 text-xs">
                          {isCommentOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id);
                                setEditingCommentText(c.content);
                              }}
                              className="font-bold text-[#7A847A] hover:text-[#E48C35]"
                            >
                              수정
                            </button>
                          )}
                          {canDeleteComment && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              className="font-bold text-red-500 hover:underline"
                            >
                              삭제
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditingThis ? (
                      <div className="mt-2 flex gap-2">
                        <input
                          value={editingCommentText}
                          onChange={(e) =>
                            setEditingCommentText(e.target.value)
                          }
                          className="flex-1 rounded-lg border border-[#EBCEAE] bg-white px-3 py-1.5 text-sm outline-none focus:border-[#E48C35]"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateComment(c.id)}
                          className="rounded-lg bg-[#E48C35] px-3 py-1.5 text-xs font-extrabold text-white"
                        >
                          저장
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommentId(null);
                            setEditingCommentText("");
                          }}
                          className="rounded-lg border border-[#EBCEAE] bg-white px-2.5 py-1.5 text-xs font-bold text-[#7A847A]"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <div className="mt-1 whitespace-pre-wrap">
                        {c.content}
                      </div>
                    )}
                  </div>
                );
              })}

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
                    const list = data || [];
                    setComments(list);
                    setCommentCounts((prev) => ({
                      ...prev,
                      [active.id]: list.length,
                    }));
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    value={cText}
                    onChange={(e) => setCText(e.target.value)}
                    placeholder="댓글을 입력하세요"
                    className="flex-1 rounded-xl border border-[#EBCEAE] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#E48C35] px-4 py-2 text-sm font-extrabold text-white"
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
              <h3 className="text-base font-extrabold">19+ 성인인증 신청</h3>
              <button
                type="button"
                onClick={() => setAdultModal(false)}
                className="text-sm text-[#7A847A]"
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
              className="w-full rounded-xl border border-[#EBCEAE] bg-[#FAF8F5] p-3.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#E48C35] py-3 text-sm font-extrabold text-white"
            >
              신청 접수하기
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
