package pl.strava.analizator.reader.adapters.http;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetAddress;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PublicAddressGuardTest {

    @ParameterizedTest
    @ValueSource(strings = {"127.0.0.1", "10.1.2.3", "172.16.0.5", "192.168.0.139", "169.254.1.1", "100.64.0.1", "0.0.0.0",
            "224.0.0.1", "255.255.255.255", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:192.168.0.1"})
    void rejectsLocalAndPrivateAddresses(String literal) throws Exception {
        assertThat(PublicAddressGuard.isPublic(InetAddress.getByName(literal))).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"8.8.8.8", "151.101.1.69", "2001:4860:4860::8888", "::ffff:8.8.8.8"})
    void allowsPublicAddresses(String literal) throws Exception {
        assertThat(PublicAddressGuard.isPublic(InetAddress.getByName(literal))).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"localhost", "nonexistent-host.invalid"})
    void rejectsLocalOrUnresolvableHostNames(String host) {
        assertThat(new PublicAddressGuard().isPublic(host)).isFalse();
    }
}
