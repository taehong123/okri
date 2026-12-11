"""Validate a decoded, signed App Store profile against the installed identity."""
import argparse
import datetime
import pathlib
import plistlib
import re


def verify(profile, certificate, team, remote_push, now=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if not re.fullmatch(r"[A-Z0-9]{10}", team):
        raise ValueError("Invalid Apple team ID")
    uuid = profile.get("UUID", "")
    if not re.fullmatch(r"[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}", uuid):
        raise ValueError("Invalid provisioning profile UUID")
    entitlements = profile.get("Entitlements", {})
    if profile.get("TeamIdentifier") != [team] or entitlements.get("application-identifier") != team + ".ai.okri.app":
        raise ValueError("Provisioning profile is not for the OKRI app and team")
    if entitlements.get("get-task-allow") is not False or profile.get("ProvisionedDevices") or profile.get("ProvisionsAllDevices"):
        raise ValueError("An App Store distribution profile is required")
    expiration = profile.get("ExpirationDate")
    if not isinstance(expiration, datetime.datetime) or expiration.replace(tzinfo=datetime.timezone.utc) <= now:
        raise ValueError("Provisioning profile is expired")
    if certificate not in profile.get("DeveloperCertificates", []):
        raise ValueError("The distribution certificate does not belong to this profile")
    if "Default" not in entitlements.get("com.apple.developer.applesignin", []):
        raise ValueError("The profile must authorize Sign in with Apple")
    if remote_push and entitlements.get("aps-environment") != "production":
        raise ValueError("Remote push requires a production APNs profile")
    return uuid


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("profile")
    parser.add_argument("certificate")
    parser.add_argument("team")
    parser.add_argument("--remote-push", action="store_true")
    args = parser.parse_args()
    with open(args.profile, "rb") as handle:
        profile = plistlib.load(handle)
    print(verify(profile, pathlib.Path(args.certificate).read_bytes(), args.team, args.remote_push))
