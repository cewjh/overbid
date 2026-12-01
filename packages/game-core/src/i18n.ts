import type { Locale } from "./types.js";

export const TAUNT_IDS = [
  "too_expensive",
  "trap_alert",
  "all_in",
  "steal_of_century",
  "rip_budget",
  "nice_try",
] as const;

export type TauntId = (typeof TAUNT_IDS)[number];

export const TAUNT_LABELS: Record<TauntId, Record<Locale, string>> = {
  too_expensive: {
    tr: "Çok pahalı!",
    en: "Way too pricey!",
  },
  trap_alert: {
    tr: "Tuzak kokusu var!",
    en: "Smells like a trap!",
  },
  all_in: {
    tr: "Hepsi masada!",
    en: "Going all-in!",
  },
  steal_of_century: {
    tr: "Yüzyılın kelepiri!",
    en: "Steal of the century!",
  },
  rip_budget: {
    tr: "Bütçe eridi!",
    en: "RIP that budget!",
  },
  nice_try: {
    tr: "İyi deneme!",
    en: "Nice try!",
  },
};

export const I18N_KEYS = [
  "app.title",
  "app.tagline",
  "home.nickname_label",
  "home.nickname_placeholder",
  "home.quick_match",
  "home.create_room",
  "home.join_code_placeholder",
  "home.join_room",
  "home.searching",
  "lobby.room_code",
  "lobby.copy_invite",
  "lobby.copied",
  "lobby.theme",
  "lobby.budget",
  "lobby.slots",
  "lobby.turn_clock",
  "lobby.seats",
  "lobby.seat_human",
  "lobby.seat_bot",
  "lobby.seat_closed",
  "lobby.start_match",
  "lobby.waiting_host",
  "match.your_turn",
  "match.waiting_for",
  "match.current_bid",
  "match.pass",
  "match.pre_pass",
  "match.pre_pass_active",
  "match.will_replace_slot",
  "match.cash",
  "match.slots",
  "match.peek_scene",
  "match.chat_placeholder",
  "match.send",
  "match.mute",
  "match.unmute",
  "judge.loading",
  "judge.fallback_notice",
  "judge.winner",
  "judge.best_buy",
  "judge.worst_overpay",
  "judge.download_card",
  "judge.share_card",
  "judge.copy_permalink",
  "judge.rematch",
] as const;

export type I18nKey = (typeof I18N_KEYS)[number];
