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
