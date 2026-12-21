package pl.strava.analizator.reader.adapters.http;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;

import org.springframework.stereotype.Component;

/**
 * The reader fetches addresses typed by the user from inside the home network, so it must not become a way to
 * reach that network (router, NAS, other containers): only hosts whose every address is public are allowed.
 */
@Component
public class PublicAddressGuard {

    /**
     * True when the host resolves and none of its addresses is local, private, link-local, CGNAT or multicast.
     * shortcut: HttpClient resolves the host again (DNS rebinding); both lookups share the JVM's 30 s positive DNS
     * cache, which closes the gap in practice. java.net.http cannot pin the checked IP while keeping Host/SNI, so
     * pinning needs another HTTP client (custom DnsResolver) — do it if the reader is ever exposed beyond one user.
     */
    public boolean isPublic(String host) {
        try {
            InetAddress[] addresses = InetAddress.getAllByName(host);
            if (addresses.length == 0) return false;
            for (InetAddress address : addresses) {
                if (!isPublic(address)) return false;
            }
            return true;
        } catch (UnknownHostException e) {
            return false;
        }
    }

    static boolean isPublic(InetAddress address) {
        if (address.isLoopbackAddress() || address.isAnyLocalAddress() || address.isLinkLocalAddress()
                || address.isSiteLocalAddress() || address.isMulticastAddress()) {
            return false;
        }
        byte[] b = address.getAddress();
        if (address instanceof Inet6Address) {
            if ((b[0] & 0xfe) == 0xfc) return false; // fc00::/7 unique local
            if (isMappedIpv4(b)) {
                try {
                    return isPublic(InetAddress.getByAddress(new byte[] {b[12], b[13], b[14], b[15]}));
                } catch (UnknownHostException e) {
                    return false;
                }
            }
            return true;
        }
        int first = b[0] & 0xff;
        int second = b[1] & 0xff;
        if (first == 0) return false; // 0.0.0.0/8
        if (first == 100 && second >= 64 && second <= 127) return false; // 100.64.0.0/10 carrier-grade NAT
        if (first == 198 && (second == 18 || second == 19)) return false; // 198.18.0.0/15 benchmarking
        return first < 240; // 240.0.0.0/4 reserved, broadcast
    }

    private static boolean isMappedIpv4(byte[] b) {
        for (int i = 0; i < 10; i++) {
            if (b[i] != 0) return false;
        }
        return (b[10] & 0xff) == 0xff && (b[11] & 0xff) == 0xff;
    }
}
