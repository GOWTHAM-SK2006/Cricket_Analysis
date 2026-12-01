package com.cpi.cpi_backend.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    
    private static class CachedUser {
        final UserDetails userDetails;
        final long timestamp;
        CachedUser(UserDetails userDetails) {
            this.userDetails = userDetails;
            this.timestamp = System.currentTimeMillis();
        }
        boolean isExpired() {
            return (System.currentTimeMillis() - timestamp) > 300_000; // 5-minute TTL
        }
    }
    
    private final java.util.Map<String, CachedUser> userCache = new java.util.concurrent.ConcurrentHashMap<>();

    private UserDetails getCachedUser(String userEmail) {
        CachedUser cached = userCache.get(userEmail);
        if (cached != null && !cached.isExpired()) {
            return cached.userDetails;
        }
        UserDetails fresh = this.userDetailsService.loadUserByUsername(userEmail);
        if (fresh != null) {
            userCache.put(userEmail, new CachedUser(fresh));
        }
        return fresh;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        final String authHeader = request.getHeader("Authorization");
        final String jwt;
        final String userEmail;

        String requestURI = request.getRequestURI();

        // Bypass JWT parsing for public endpoints completely
        if (requestURI.startsWith("/api/auth/") ||
            requestURI.startsWith("/api/public/") ||
            requestURI.equals("/signup") || requestURI.equals("/login") ||
            requestURI.equals("/become-a-partner") ||
            requestURI.startsWith("/_next/") || requestURI.startsWith("/static/") ||
            requestURI.equals("/favicon.ico") || requestURI.equals("/")) {
            filterChain.doFilter(request, response);
            return;
        }

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        jwt = authHeader.substring(7);
        try {
            userEmail = jwtService.extractUsername(jwt);

            if (userEmail != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                UserDetails userDetails = getCachedUser(userEmail);
                if (jwtService.isTokenValid(jwt, userDetails)) {
                    UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );
                    authToken.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request)
                    );
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
            filterChain.doFilter(request, response);
        } catch (ExpiredJwtException ex) {
            SecurityContextHolder.clearContext();
            
            // If it is a protected backend API request, return 401 Unauthorized
            if (requestURI.startsWith("/api/")) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"JWT token has expired\",\"status\":401}");
                response.getWriter().flush();
            } else {
                // If it is a public page (or frontend route), let the request continue as unauthenticated
                filterChain.doFilter(request, response);
            }
        } catch (JwtException | IllegalArgumentException ex) {
            SecurityContextHolder.clearContext();
            
            if (requestURI.startsWith("/api/")) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"Invalid JWT token\",\"status\":401}");
                response.getWriter().flush();
            } else {
                filterChain.doFilter(request, response);
            }
        }
    }
}
