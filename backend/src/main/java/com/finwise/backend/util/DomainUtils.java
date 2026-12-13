package com.finwise.backend.util;

import com.finwise.backend.exception.BadRequestException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;
import org.bson.types.ObjectId;

/**
 * Shared validation and formatting helpers for ObjectId, money scale, and budget periods.
 */
public final class DomainUtils {

    private static final DateTimeFormatter DISPLAY_MONTH_YEAR =
            DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);

    private DomainUtils() {
    }

    public static ObjectId parseObjectId(String rawId, String fieldName) {
        if (rawId == null || !ObjectId.isValid(rawId.trim())) {
            throw new BadRequestException("Invalid " + fieldName + " identifier");
        }
        return new ObjectId(rawId.trim());
    }

    public static BigDecimal scaleMoney(BigDecimal value) {
        if (value == null) {
            return null;
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    public static String toPeriodKey(LocalDate date) {
        return String.format("%04d-%02d", date.getYear(), date.getMonthValue());
    }

    public static String resolvePeriodKey(String periodKey, String displayPeriod) {
        if (periodKey != null && !periodKey.isBlank()) {
            String trimmed = periodKey.trim();
            try {
                YearMonth ym = YearMonth.parse(trimmed);
                return ym.toString();
            } catch (DateTimeParseException ex) {
                throw new BadRequestException("periodKey must be in YYYY-MM format");
            }
        }
        if (displayPeriod != null && !displayPeriod.isBlank()) {
            String trimmed = displayPeriod.trim();
            try {
                return YearMonth.parse(trimmed).toString();
            } catch (DateTimeParseException ignored) {
                try {
                    return YearMonth.parse(trimmed, DISPLAY_MONTH_YEAR).toString();
                } catch (DateTimeParseException ex) {
                    throw new BadRequestException("period must be YYYY-MM or 'Month YYYY'");
                }
            }
        }
        return YearMonth.now(ZoneOffset.UTC).toString();
    }

    public static String formatDisplayPeriod(String periodKey, String providedDisplayPeriod) {
        if (providedDisplayPeriod != null && !providedDisplayPeriod.isBlank()) {
            return providedDisplayPeriod.trim();
        }
        return YearMonth.parse(periodKey).format(DISPLAY_MONTH_YEAR);
    }
}
