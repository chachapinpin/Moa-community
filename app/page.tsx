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
      {/* 1. 상단 헤더: 클릭 시 메인 홈 복귀 & 관리자 설정 사이트 타이틀 연동 */}
      <header className="relative z-10 w-full bg-[#F7D070]">
        <div className="flex w-full items-center justify-center px-3 py-5 sm:px-4">
          <button
            type="button"
            onClick={goHome}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl px-6 py-1 transition hover:opacity-85"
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
