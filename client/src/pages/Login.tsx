import { supportsPasskeys, useLogin, usePasskeyUnlock, useUsers } from "@/hooks/use-auth";
import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { ArrowUpRight, Fingerprint, KeyRound, Loader2, Sun, Waves } from "lucide-react";
import type { PublicUser } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function FamilyTile({ profile, onSelect, disabled }: {
  profile: PublicUser;
  onSelect: () => void;
  disabled: boolean;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const parent = profile.role === "parent";
  const name = parent ? "Parents" : profile.username;
  const photo = parent ? "parents" : profile.username.toLowerCase();
  const hasPhoto = ["parents", "max", "mason"].includes(photo) && !photoFailed;
  const avatar = profile.avatar && !/^(?:data:|https?:)/.test(profile.avatar) ? profile.avatar : parent ? "☀️" : "🌺";

  return (
    <button className="family-tile" data-profile={photo} type="button" disabled={disabled} onClick={onSelect}>
      <span className="family-tile-photo">
        {hasPhoto ? (
          <img src={`/images/${photo}-tile.jpg`} alt="" onError={() => setPhotoFailed(true)} />
        ) : <span className="family-tile-avatar" aria-hidden="true">{avatar}</span>}
        {parent && <span className="family-tile-lock"><KeyRound size={14} aria-hidden="true" /> Locked</span>}
      </span>
      <span className="family-tile-label">
        <span>
          <span className="family-tile-name">{name}</span>
          <span className="family-tile-detail">{parent ? "Family dashboard" : "My chores & rewards"}</span>
        </span>
        <span className="family-tile-arrow"><ArrowUpRight size={18} aria-hidden="true" /></span>
      </span>
    </button>
  );
}

export default function Login() {
  const { data: users, isLoading, isError, refetch } = useUsers();
  const login = useLogin();
  const unlock = usePasskeyUnlock();
  const [, setLocation] = useLocation();
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const busy = login.isPending || unlock.isPending;
  const profiles = users?.slice().sort((a, b) => Number(b.role === "parent") - Number(a.role === "parent")
    || a.username.localeCompare(b.username));

  function selectProfile(profile: PublicUser) {
    setError("");
    if (profile.role === "parent") {
      setPin("");
      setSelectedUser(profile.username);
      return;
    }
    login.mutate({ username: profile.username }, {
      onSuccess: () => setLocation("/dashboard/kid"),
      onError: error => setError(error.message),
    });
  }

  function submitPin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUser || busy) return;
    setError("");
    login.mutate({ username: selectedUser, password: pin }, {
      onSuccess: () => setLocation("/dashboard/parent"),
      onError: error => {
        setError(error.message);
        setPin("");
      },
    });
  }

  function promptPasskey() {
    if (!selectedUser || busy) return;
    setError("");
    unlock.mutate(selectedUser, {
      onSuccess: () => setLocation("/dashboard/parent"),
      onError: error => setError(error.name === "NotAllowedError"
        ? "Passkey unlock ended. Try again or enter your PIN."
        : error.message),
    });
  }

  return (
    <div className="island-scene island-home min-h-dvh">
      <header className="island-home-nav">
        <div className="flex items-center gap-2.5">
          <span className="island-mark"><Sun size={20} aria-hidden="true" /></span>
          <span className="text-lg font-bold tracking-tight">Chore-rency</span>
        </div>
        <span className="island-home-family"><Waves size={16} aria-hidden="true" /> Lozano family</span>
      </header>

      <main className="island-home-main">
        <div className="island-home-intro">
          <h1 className="island-heading">Aloha, family<span>!</span></h1>
          <p>Choose your profile to open your chores and rewards.</p>
        </div>
        {isLoading && <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" role="status" aria-label="Loading profiles" />}
        {isError && (
          <div className="island-glass mx-auto w-fit rounded-2xl p-4 text-center" role="alert">
            <p className="mb-3">Could not load family profiles.</p>
            <Button onClick={() => refetch()}>Try again</Button>
          </div>
        )}
        <div className="family-tiles">
          {profiles?.map(profile => (
            <FamilyTile key={profile.id} profile={profile} disabled={busy} onSelect={() => selectProfile(profile)} />
          ))}
        </div>
        {!selectedUser && error && <p className="island-glass mt-4 rounded-xl p-3" role="alert">{error}</p>}
      </main>

      <Dialog open={!!selectedUser} onOpenChange={open => {
        if (!open && !busy) {
          setSelectedUser(null);
          setError("");
        }
      }}>
        <DialogContent className="island-dialog sm:max-w-md">
          <DialogHeader>
            <div className="island-mark mb-2"><KeyRound size={19} aria-hidden="true" /></div>
            <DialogTitle className="island-heading text-2xl">Parent unlock</DialogTitle>
            <DialogDescription>Use your device passkey or enter your parent PIN.</DialogDescription>
          </DialogHeader>
          {supportsPasskeys() && (
            <Button type="button" onClick={promptPasskey} disabled={busy} className="h-12 gap-2">
              <Fingerprint size={19} aria-hidden="true" />
              {unlock.isPending ? "Waiting for your device…" : "Unlock with passkey"}
            </Button>
          )}
          <form onSubmit={submitPin} className="grid gap-3">
            <label htmlFor="parent-pin" className="text-sm font-semibold">Parent PIN</label>
            <Input
              id="parent-pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              autoComplete="off"
              maxLength={4}
              required
              value={pin}
              onChange={event => setPin(event.target.value.replace(/\D/g, ""))}
              className="h-12 text-center text-xl tracking-[.55em]"
            />
            <Button type="submit" variant="outline" className="h-12" disabled={busy || pin.length !== 4}>
              {login.isPending ? "Unlocking…" : "Unlock with PIN"}
            </Button>
          </form>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
