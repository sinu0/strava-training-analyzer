package pl.strava.analizator.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

class ArchitectureTest {

    // Feature packages (pl.strava.analizator.<feature>.{domain,application,adapters}) sit next to the layered
    // packages; every layer rule matches both layouts.
    private static final String[] INFRA = {"..infrastructure..", "..adapters.."};
    private static final String[] WEB = {"..infrastructure.web..", "..adapters.web.."};
    private static final String[] PERSISTENCE = {"..infrastructure.persistence..", "..adapters.persistence.."};

    private static JavaClasses classes;

    @BeforeAll
    static void importClasses() {
        classes = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("pl.strava.analizator");
    }

    @Test
    void today_comes_from_the_app_clock() {
        // the container runs in UTC: a zone-less now() puts 00:00–02:00 in Warsaw on the wrong day
        noClasses().should().callMethod(java.time.LocalDate.class, "now")
                .orShould().callMethod(java.time.LocalDateTime.class, "now")
                .orShould().callMethod(java.time.OffsetDateTime.class, "now")
                .orShould().callMethod(java.time.ZonedDateTime.class, "now")
                .because("today is the athlete's day: use now(clock) with the injected Clock")
                .check(classes);
    }

    @Test
    void domain_should_not_depend_on_infrastructure() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat().resideInAnyPackage(INFRA)
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void domain_should_not_depend_on_application() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat().resideInAPackage("..application..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void domain_should_not_use_spring() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat().resideInAPackage("org.springframework..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void domain_should_not_use_jakarta_persistence() {
        noClasses().that().resideInAPackage("..domain..")
                .should().dependOnClassesThat().resideInAPackage("jakarta.persistence..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void application_should_not_depend_on_infrastructure() {
        noClasses().that().resideInAPackage("..application..")
                .should().dependOnClassesThat().resideInAnyPackage(INFRA)
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void infrastructure_web_should_not_depend_on_persistence() {
        noClasses().that().resideInAnyPackage(WEB)
                .should().dependOnClassesThat().resideInAnyPackage(PERSISTENCE)
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void infrastructure_web_should_not_depend_on_strava() {
        noClasses().that().resideInAnyPackage(WEB)
                .should().dependOnClassesThat().resideInAPackage("..infrastructure.strava..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void infrastructure_web_should_not_depend_on_weather_infrastructure() {
        noClasses().that().resideInAnyPackage(WEB)
                .should().dependOnClassesThat().resideInAnyPackage("..infrastructure.weather..", "..weather.adapters.openmeteo..",
                        "..weather.adapters.scheduling..", "..weather.adapters.environment..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void weather_adapters_should_only_be_used_inside_weather() {
        // other features see weather through weather.domain / weather.application only
        noClasses().that().resideOutsideOfPackage("..weather..")
                .should().dependOnClassesThat().resideInAPackage("..weather.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void heatmap_adapters_should_only_be_used_inside_heatmap() {
        noClasses().that().resideOutsideOfPackage("..heatmap..")
                .should().dependOnClassesThat().resideInAPackage("..heatmap.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void routes_adapters_should_only_be_used_inside_routes() {
        noClasses().that().resideOutsideOfPackage("..routes..")
                .should().dependOnClassesThat().resideInAPackage("..routes.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void feedback_adapters_should_only_be_used_inside_feedback() {
        noClasses().that().resideOutsideOfPackage("..feedback..")
                .should().dependOnClassesThat().resideInAPackage("..feedback.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void elevation_adapters_should_only_be_used_inside_elevation() {
        noClasses().that().resideOutsideOfPackage("..elevation..")
                .should().dependOnClassesThat().resideInAPackage("..elevation.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void quality_adapters_should_only_be_used_inside_quality() {
        noClasses().that().resideOutsideOfPackage("..quality..")
                .should().dependOnClassesThat().resideInAPackage("..quality.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void segments_adapters_should_only_be_used_inside_segments() {
        noClasses().that().resideOutsideOfPackage("..segments..")
                .should().dependOnClassesThat().resideInAPackage("..segments.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void records_adapters_should_only_be_used_inside_records() {
        noClasses().that().resideOutsideOfPackage("..records..")
                .should().dependOnClassesThat().resideInAPackage("..records.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void gamification_adapters_should_only_be_used_inside_gamification() {
        noClasses().that().resideOutsideOfPackage("..gamification..")
                .should().dependOnClassesThat().resideInAPackage("..gamification.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void form_adapters_should_only_be_used_inside_form() {
        noClasses().that().resideOutsideOfPackage("..form..")
                .should().dependOnClassesThat().resideInAPackage("..form.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void health_adapters_should_only_be_used_inside_health() {
        noClasses().that().resideOutsideOfPackage("..health..")
                .should().dependOnClassesThat().resideInAPackage("..health.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void equipment_adapters_should_only_be_used_inside_equipment() {
        noClasses().that().resideOutsideOfPackage("..equipment..")
                .should().dependOnClassesThat().resideInAPackage("..equipment.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void weight_adapters_should_only_be_used_inside_weight() {
        noClasses().that().resideOutsideOfPackage("..weight..")
                .should().dependOnClassesThat().resideInAPackage("..weight.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void preferences_adapters_should_only_be_used_inside_preferences() {
        noClasses().that().resideOutsideOfPackage("..preferences..")
                .should().dependOnClassesThat().resideInAPackage("..preferences.adapters..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void controllers_should_go_through_services_not_ports() {
        // repositories and other ports belong to application services; a controller holding one grows logic
        noClasses().that().resideInAnyPackage(WEB)
                .should().dependOnClassesThat().resideInAPackage("..domain.port..")
                .allowEmptyShould(true)
                .check(classes);
    }

    // --- AI Module specific rules ---

    @Test
    void domain_ai_should_not_depend_on_jackson() {
        noClasses().that().resideInAPackage("..domain.ai..")
                .should().dependOnClassesThat().resideInAPackage("com.fasterxml.jackson..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void domain_ai_should_not_depend_on_lombok_annotations_that_add_spring() {
        // Domain AI should only use pure Java + Lombok value types
        noClasses().that().resideInAPackage("..domain.ai..")
                .should().dependOnClassesThat().resideInAPackage("org.springframework..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void infrastructure_ai_should_not_depend_on_persistence() {
        noClasses().that().resideInAPackage("..infrastructure.ai..")
                .should().dependOnClassesThat().resideInAPackage("..infrastructure.persistence..")
                .allowEmptyShould(true)
                .check(classes);
    }

    @Test
    void application_ai_should_not_depend_on_infrastructure_ai() {
        noClasses().that().resideInAPackage("..application.ai..")
                .should().dependOnClassesThat().resideInAPackage("..infrastructure.ai..")
                .allowEmptyShould(true)
                .check(classes);
    }
}
