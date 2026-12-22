package pl.strava.analizator.infrastructure.web;

import java.io.IOException;

import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import pl.strava.analizator.domain.i18n.Lang;

/** Answers in the language the app is set to: {@code Accept-Language} from the frontend, {@code ?lang=} in plain download links. */
@Component
public class LanguageFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // GET only: reading a parameter of a POST could consume its body
        String link = "GET".equals(request.getMethod()) ? request.getParameter("lang") : null;
        Lang.use(link != null ? link : request.getHeader(HttpHeaders.ACCEPT_LANGUAGE));
        try {
            chain.doFilter(request, response);
        } finally {
            Lang.clear(); // the thread goes back to the pool
        }
    }
}
