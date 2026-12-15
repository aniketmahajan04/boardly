package io.boardly.dmo;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/")
public class DemoController {

    @GetMapping("/")
    public String demo(@RequestParam String param) {
        return "working";
    }

}
