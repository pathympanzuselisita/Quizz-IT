import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import {
  Friend,
  FriendRequest,
  Invite,
  INVITE_TTL_MS,
  startPresence,
  subscribeBlocks,
  subscribeFriendRequests,
  subscribeFriends,
  subscribeInvites,
} from './social';

export type SocialState = {
  enabled: boolean;
  myUid?: string;
  myName: string;
  friends: Friend[];
  requests: FriendRequest[];
  invites: Invite[];
  blocked: Set<string>;
};

const empty: SocialState = { enabled: false, myName: '', friends: [], requests: [], invites: [], blocked: new Set() };
const Ctx = createContext<SocialState>(empty);

/** Suit en direct les amis, demandes, invitations et blocages du joueur connecté. */
export function SocialProvider({ uid, name, children }: { uid?: string; name: string; children: ReactNode }) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!uid) return;
    startPresence();
    const offs = [subscribeFriends(setFriends), subscribeFriendRequests(setRequests), subscribeInvites(setInvites), subscribeBlocks(setBlocked)];
    // Les invitations expirent au bout de 10 min : on rafraîchit l'affichage régulièrement
    const tick = setInterval(() => setInvites((l) => [...l]), 30_000);
    return () => {
      offs.forEach((o) => o());
      clearInterval(tick);
      setFriends([]);
      setRequests([]);
      setInvites([]);
      setBlocked(new Set());
    };
  }, [uid]);

  const value: SocialState = uid
    ? { enabled: true, myUid: uid, myName: name, friends, requests, invites: invites.filter((i) => !blocked.has(i.from) && Date.now() - i.at < INVITE_TTL_MS), blocked }
    : { ...empty, myName: name };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSocial = () => useContext(Ctx);
