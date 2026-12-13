package io.khadijah.smartcoursehub.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

@Component
public class JwtFilter extends OncePerRequestFilter {

    static final String SESSION_INVALID = "Your session is no longer valid. Please sign in again.";

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UsersRepository usersRepository;

    /**
     * M6 / BUG-05: a token used to be trusted for its whole lifetime, so an account an admin
     * deactivated (or whose role changed, or that was deleted) kept working until the token
     * expired, and a broken or expired token was silently treated as "anonymous" (403), which the
     * website showed as "Could not load ...". Now every request with a Bearer token is checked
     * against the current account: anything not valid is answered with 401, and the website signs
     * the user out. Login and registration (/api/auth/**) are not checked, so an old token stored
     * in the browser can never block signing in again.
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        final String authorizationHeader = request.getHeader("Authorization");
        boolean authEndpoint = request.getRequestURI().startsWith("/api/auth/");

        if (!authEndpoint && authorizationHeader != null && authorizationHeader.startsWith("Bearer ")
                && SecurityContextHolder.getContext().getAuthentication() == null) {
            String jwt = authorizationHeader.substring(7);
            String email;
            String role;
            Long userId;
            try {
                email = jwtUtil.extractUsername(jwt);
                role = jwtUtil.extractRole(jwt);
                userId = jwtUtil.extractUserId(jwt);
                if (email == null || userId == null || !jwtUtil.validateToken(jwt)) {
                    throw new IllegalStateException("invalid token");
                }
            } catch (Exception e) {
                rejectSession(response);
                return;
            }

            Users user = usersRepository.findById(userId).orElse(null);
            if (user == null || !Boolean.TRUE.equals(user.getEnabled())
                    || !user.getEmail().equalsIgnoreCase(email) || !user.getRole().equals(role)) {
                rejectSession(response);
                return;
            }

            SimpleGrantedAuthority authority = new SimpleGrantedAuthority("ROLE_" + role);
            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                    email, null, Collections.singletonList(authority));
            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

            // Store userId in request for controllers to use
            request.setAttribute("userId", userId);
            request.setAttribute("userEmail", email);
            request.setAttribute("userRole", role);

            SecurityContextHolder.getContext().setAuthentication(authToken);
        }

        filterChain.doFilter(request, response);
    }

    private void rejectSession(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"success\":false,\"message\":\"" + SESSION_INVALID + "\",\"data\":null}");
    }
}
